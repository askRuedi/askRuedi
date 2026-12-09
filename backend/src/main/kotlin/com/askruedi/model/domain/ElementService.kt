package com.askruedi.model.domain

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import com.askruedi.core.web.FieldError
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.web.RuediJson
import com.askruedi.core.web.Validation
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.persistence.ModelDeploymentEnvironmentTable
import com.askruedi.model.persistence.ModelElementTable
import com.askruedi.model.persistence.ModelElementTechnologyTable
import com.askruedi.model.persistence.ModelGroupTable
import com.askruedi.model.persistence.ModelRelationshipTable
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.inject.Instance
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.inSubQuery
import org.jetbrains.exposed.v1.core.isNull
import org.jetbrains.exposed.v1.core.locate
import org.jetbrains.exposed.v1.core.neq
import org.jetbrains.exposed.v1.core.notInList
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.time.Instant
import java.util.UUID

/** The one place the rules for elements live. REST and MCP both go through it. */
@ApplicationScoped
class ElementService(
    private val db: Db,
    private val workspaces: WorkspaceService,
    private val dependents: Instance<ElementDependents>,
    private val assignments: TechnologyAssignments,
) {

    private val t = ModelElementTable
    private val relationships = ModelRelationshipTable
    private val groups = ModelGroupTable
    private val environments = ModelDeploymentEnvironmentTable
    private val links = ModelElementTechnologyTable

    fun list(workspace: String, filter: ElementFilter, request: PageRequest): Page<Element> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val query = t.selectAll().where { t.workspaceId eq workspaceId }
        filter.kind?.let { kind -> query.andWhere { t.kind eq kind.wire } }
        filter.external?.let { external -> query.andWhere { t.external eq external } }
        filter.parent?.let { parent -> query.andWhere { t.parentId eq parent } }
        filter.group?.let { group -> query.andWhere { t.groupId eq group } }
        filter.environment?.let { environment -> query.andWhere { t.environmentId eq environment } }
        filter.instanceOf?.let { instanceOf -> query.andWhere { t.instanceOfId eq instanceOf } }
        filter.q?.takeIf { it.isNotBlank() }?.let { q ->
            // An instance has no name of its own; it is found by the name of what it instantiates.
            val needle = nameKey(q)
            val named = t.select(t.id).where { (t.workspaceId eq workspaceId) and (t.nameKey.locate(needle) greater 0) }
            query.andWhere {
                ((t.instanceOfId.isNull()) and (t.nameKey.locate(needle) greater 0)) or (t.instanceOfId inSubQuery named)
            }
        }
        filter.ids?.let { ids -> query.andWhere { t.id inList ids } }
        val total = query.count()
        val column = when (request.sortField) {
            "external" -> t.external
            "kind" -> t.kind
            "createdAt" -> t.createdAt
            "updatedAt" -> t.updatedAt
            else -> t.nameKey
        }
        val order = if (request.descending) SortOrder.DESC else SortOrder.ASC
        val rows = query.orderBy(column to order, t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .limit(request.size).offset(request.offset)
            .toList()
        Page(toElements(rows, workspaceId, workspace), total, request.page, request.size)
    }

    /** Every element of the workspace, in the order of [Kind], each kind ordered by name. */
    fun all(workspace: String): List<Element> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        toElements(t.selectAll().where { t.workspaceId eq workspaceId }.toList(), workspaceId, workspace)
            .sortedWith(compareBy({ it.kind.ordinal }, { nameKey(it.name) }, { it.id }))
    }

    fun get(workspace: String, id: String, kind: Kind? = null): Element = db.tx {
        find(workspaces.idOf(workspace), workspace, id, kind) ?: throw notFound(kind, id)
    }

    fun create(workspace: String, new: NewElement): Element = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val kind = new.kind
        val name = new.name?.trim().orEmpty()
        val description = new.description?.trim()?.ifEmpty { null }
        val external = if (kind.canBeExternal()) new.external ?: false else null

        val v = Validation()
        val containerType = containerTypeFor(v, kind, new.containerType)
        if (kind.isInstance()) {
            v.check(name.isEmpty(), "name", NO_OWN_NAME)
            v.check(description == null, "description", NO_OWN_DESCRIPTION)
        } else {
            validateText(v, name, description)
        }
        refuseWhatDoesNotApply(v, kind, new.external, new.instances, new.instanceOf)
        val technologies = assignments.wanted(v, workspaceId, emptyList(), new.technologies, new.technology)
        val parent = parentFor(v, workspaceId, workspace, kind, new.parent)
        val environmentId = environmentFor(v, workspaceId, kind, parent, new.environment)
        val instances = instancesFor(v, kind, new.instances)
        val instanceOfId = instanceOfFor(v, workspaceId, workspace, kind, new.instanceOf)
        val groupId = groupFor(v, workspaceId, kind, parent?.id, new.group)
        v.throwIfInvalid()

        val scopeId = parent?.id ?: environmentId ?: workspaceId
        val key = instanceOfId ?: nameKey(name)
        requireFree(workspaceId, scopeId, kind, key, exceptId = null)
        val now = System.currentTimeMillis()
        val id = UUID.randomUUID().toString()
        t.insert {
            it[t.id] = id
            it[t.workspaceId] = workspaceId
            it[t.kind] = kind.wire
            it[t.name] = name
            it[nameKey] = key
            it[t.description] = description
            it[t.external] = external
            it[t.containerType] = containerType?.wire
            it[t.parentId] = parent?.id
            it[t.groupId] = groupId
            it[t.environmentId] = environmentId
            it[t.instanceOfId] = instanceOfId
            it[t.instances] = instances
            it[t.scopeId] = scopeId
            it[createdAt] = now
            it[updatedAt] = now
            it[version] = 1
        }
        assignments.write(links, id, technologies)
        find(workspaceId, workspace, id, null)!!
    }

    fun update(workspace: String, id: String, change: ElementChange, kind: Kind? = null): Element = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val current = find(workspaceId, workspace, id, kind) ?: throw notFound(kind, id)
        val its = current.kind
        val name = change.name?.trim() ?: current.name
        val description = if (change.description == null) current.description else change.description.trim().ifEmpty { null }
        val external = if (its.canBeExternal()) change.external ?: current.external else null

        val v = Validation()
        val containerType = if (change.containerType == null) current.containerType else containerTypeFor(v, its, change.containerType)
        if (its.isInstance()) {
            // Sending back the name that was read is fine; it still is not the instance's own.
            v.check(name == current.name, "name", NO_OWN_NAME)
            v.check(description == null, "description", NO_OWN_DESCRIPTION)
        } else {
            validateText(v, name, description)
        }
        refuseWhatDoesNotApply(v, its, change.external, change.instances, instanceOf = null)
        val technologies = assignments.wanted(v, workspaceId, current.technologies, change.technologies, change.technology)
        v.check(change.environment == null || change.environment == current.environment, "environment", "cannot change")
        v.check(change.instanceOf == null || change.instanceOf == current.instanceOf, "instanceOf", "cannot change")
        val instances = when {
            !its.hasInstances() -> null
            change.instances == null -> current.instances
            else -> instancesFor(v, its, change.instances)
        }

        // An empty parent asks for none: the top of the environment, for a deployment node.
        val wantedParent = if (change.parent == null) current.parent else change.parent.ifBlank { null }
        val moving = wantedParent != current.parent
        val parentId = if (moving) parentFor(v, workspaceId, workspace, its, wantedParent)?.also { parent ->
            if (its.isDeployment()) {
                v.check(parent.environment == current.environment, "parent", "is in another deployment environment")
                v.check(
                    parent.id != id && !hierarchyOf(workspaceId).isAncestor(id, parent.id),
                    "parent", "cannot be the element itself or something inside it",
                )
            }
        }?.id else current.parent
        if (moving && parentId != null) refuseMoveOntoRelationship(v, workspaceId, id, parentId)
        // A group belongs to one parent, so it does not travel with a move.
        val wantedGroup = change.group ?: if (moving) "" else current.group
        val groupId = groupFor(v, workspaceId, its, parentId, wantedGroup)
        v.throwIfInvalid()

        val scopeId = parentId ?: current.environment ?: workspaceId
        val key = current.instanceOf ?: nameKey(name)
        requireFree(workspaceId, scopeId, its, key, exceptId = id)
        val changed = t.update({ (t.id eq id) and (t.version eq change.version) }) {
            if (!its.isInstance()) {
                it[t.name] = name
                it[nameKey] = key
            }
            it[t.description] = description
            it[t.external] = external
            it[t.containerType] = containerType?.wire
            it[t.parentId] = parentId
            it[t.groupId] = groupId
            it[t.instances] = instances
            it[t.scopeId] = scopeId
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        if (changed == 0) {
            throw RuediException.stale(its.label, RuediJson.encodeToJsonElement(Element.serializer(), current))
        }
        if (technologies != current.technologies) assignments.write(links, id, technologies)
        find(workspaceId, workspace, id, null)!!
    }

    /** Deletes the element and everything inside it, and says what went with it. */
    fun delete(workspace: String, id: String, kind: Kind? = null): Deletion = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        find(workspaceId, workspace, id, kind) ?: throw notFound(kind, id)
        val levels = hierarchyOf(workspaceId).descendantsByDepth(id)
        val inside = levels.flatten()
        val own = inside + id
        // Instances of what goes live elsewhere, on deployment nodes. The database removes them; they are counted here.
        val instances = t.select(t.id).where { (t.instanceOfId inList own) and (t.id notInList own) }.map { it[t.id] }
        val also = mutableMapOf<String, Int>()
        val others = inside + instances
        if (others.isNotEmpty()) {
            also += t.select(t.kind).where { t.id inList others }.map { it[t.kind] }.groupingBy { it }.eachCount()
        }
        // The database removes relationships with their ends, and groups with the element whose children they hold.
        val going = own + instances
        val lines = relationships.select(relationships.id)
            .where { (relationships.sourceId inList going) or (relationships.targetId inList going) }
            .count().toInt()
        if (lines > 0) also["relationship"] = lines
        val sets = groups.select(groups.id).where { groups.parentId inList going }.count().toInt()
        if (sets > 0) also["group"] = sets
        // What other modules lose with them, for example the views scoped to any of them.
        for (module in dependents) {
            for ((what, count) in module.goingWith(workspaceId, going)) also.merge(what, count, Int::plus)
        }
        // Deepest first, so that no database has to cascade through the levels itself.
        for (level in levels.reversed()) t.deleteWhere { t.id inList level }
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        Deletion(id, also)
    }

    private fun find(workspaceId: String, workspace: String, id: String, kind: Kind?): Element? =
        toElements(t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }.toList(), workspaceId, workspace)
            .singleOrNull()
            ?.takeIf { kind == null || it.kind == kind }

    /** The parent an element of [kind] is to sit in, or null: it has none, or the reason is recorded in [v]. */
    private fun parentFor(v: Validation, workspaceId: String, workspace: String, kind: Kind, parent: String?): Element? {
        val allowed = parentKindsOf(kind)
        val wanted = allowed.joinToString(" or ") { it.label }
        if (allowed.isEmpty()) {
            v.check(parent.isNullOrBlank(), "parent", "must be empty: a ${kind.label} is top-level")
            return null
        }
        if (parent.isNullOrBlank()) {
            v.check(!kind.needsParent(), "parent", "is required: a ${kind.label} sits inside a $wanted")
            return null
        }
        val found = find(workspaceId, workspace, parent, null)
        if (found == null) {
            v.check(false, "parent", "is not an element of this workspace")
            return null
        }
        if (found.kind !in allowed) {
            v.check(false, "parent", "must be a $wanted, not a ${found.kind.label}")
            return null
        }
        return found
    }

    /** The environment a new deployment element belongs to: its parent's, or the one named for a node at the top. */
    private fun environmentFor(v: Validation, workspaceId: String, kind: Kind, parent: Element?, environment: String?): String? {
        val given = environment?.takeIf { it.isNotBlank() }
        if (!kind.isDeployment()) {
            v.check(given == null, "environment", "does not apply to a ${kind.label}")
            return null
        }
        if (parent != null) {
            v.check(given == null || given == parent.environment, "environment", "must be the environment of the parent")
            return parent.environment
        }
        // Without a parent only a deployment node gets this far without an error on `parent`.
        if (kind.needsParent()) return null
        if (given == null) {
            v.check(false, "environment", "is required for a deployment node without a parent")
            return null
        }
        val exists = environments.select(environments.id)
            .where { (environments.id eq given) and (environments.workspaceId eq workspaceId) }
            .any()
        v.check(exists, "environment", "is not a deployment environment of this workspace")
        return given.takeIf { exists }
    }

    /** How many of a deployment node there are; nothing given means one. */
    private fun instancesFor(v: Validation, kind: Kind, instances: String?): String? {
        if (!kind.hasInstances()) return null
        val value = instances?.trim()?.ifEmpty { null } ?: return DEFAULT_INSTANCES
        v.check(validInstances(value), "instances", "must be a number or a range such as 4, 0..1, 2..N")
        return value
    }

    /** What a new instance is an instance of: a software system or container of this workspace, as its kind asks. */
    private fun instanceOfFor(v: Validation, workspaceId: String, workspace: String, kind: Kind, instanceOf: String?): String? {
        val wanted = instantiates(kind) ?: return null
        if (instanceOf.isNullOrBlank()) {
            v.check(false, "instanceOf", "is required: the ${wanted.label} this is an instance of")
            return null
        }
        val found = find(workspaceId, workspace, instanceOf, null)
        if (found == null) {
            v.check(false, "instanceOf", "is not an element of this workspace")
            return null
        }
        v.check(found.kind == wanted, "instanceOf", "must be a ${wanted.label}, not a ${found.kind.label}")
        return instanceOf
    }

    /** The id of the group an element is to be in, or null: none, or the reason is recorded in [v]. */
    private fun groupFor(v: Validation, workspaceId: String, kind: Kind, parentId: String?, group: String?): String? {
        if (group.isNullOrBlank()) return null
        if (!kind.hasGroup()) {
            v.check(false, "group", "does not apply to a ${kind.label}")
            return null
        }
        val found = groups.select(groups.id, groups.parentId)
            .where { (groups.id eq group) and (groups.workspaceId eq workspaceId) }
            .singleOrNull()
        if (found == null) {
            v.check(false, "group", "is not a group of this workspace")
            return null
        }
        v.check(
            found[groups.parentId] == parentId, "group",
            if (parentId == null) "must be a group of the workspace, not of a software system or container"
            else "must be a group of the element's parent",
        )
        return group
    }

    /**
     * A relationship never connects an element with one it sits inside. Moving [id] under [newParent]
     * must not create such a pair, for the element itself or for anything inside it.
     */
    private fun refuseMoveOntoRelationship(v: Validation, workspaceId: String, id: String, newParent: String) {
        val hierarchy = hierarchyOf(workspaceId)
        val moved = hierarchy.descendants(id) + id
        val above = hierarchy.ancestors(newParent) + newParent
        val clash = relationships.select(relationships.id)
            .where {
                ((relationships.sourceId inList moved) and (relationships.targetId inList above)) or
                    ((relationships.targetId inList moved) and (relationships.sourceId inList above))
            }
            .any()
        v.check(
            !clash, "parent",
            "would put this element inside one that it, or something inside it, has a relationship with; change or delete that relationship first",
        )
    }

    /**
     * Within its scope an element's [key] is unique among its kind: the normalised name, or for an
     * instance the id of what it is an instance of.
     */
    private fun requireFree(workspaceId: String, scopeId: String, kind: Kind, key: String, exceptId: String?) {
        val clash = t.selectAll()
            .where { (t.workspaceId eq workspaceId) and (t.scopeId eq scopeId) and (t.kind eq kind.wire) and (t.nameKey eq key) }
            .apply { if (exceptId != null) andWhere { t.id neq exceptId } }
            .map { it[t.name] }
            .firstOrNull() ?: return
        if (kind.isInstance()) {
            throw RuediException(
                409, RuediException.NAME_TAKEN,
                "This deployment node already holds an instance of it. For several copies, set the node's instances.",
                listOf(FieldError("instanceOf", "already has an instance on this deployment node")),
            )
        }
        val where = when (scopeId) {
            workspaceId -> "This workspace"
            else -> if (kind.isDeployment()) "This place in the deployment" else "Its parent"
        }
        throw RuediException(
            409, RuediException.NAME_TAKEN,
            "$where already has a ${kind.label} named '$clash'. Names are compared without regard to case.",
            listOf(FieldError("name", "is already used by another ${kind.label}")),
        )
    }

    private fun validateText(v: Validation, name: String, description: String?) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
        v.check((description?.length ?: 0) <= MAX_DESCRIPTION, "description", "must be at most $MAX_DESCRIPTION characters")
    }

    /** A field counts as given when it has a value; an empty text is how a caller says "none". */
    private fun refuseWhatDoesNotApply(
        v: Validation, kind: Kind, external: Boolean?, instances: String?, instanceOf: String?,
    ) {
        v.check(kind.canBeExternal() || external == null, "external", "does not apply to a ${kind.label}; it follows its software system")
        v.check(kind.hasInstances() || instances.isNullOrBlank(), "instances", "applies to deployment nodes only")
        v.check(kind.isInstance() || instanceOf.isNullOrBlank(), "instanceOf", "does not apply to a ${kind.label}")
    }

    /** The type a caller named, if any: empty means none, and only a container may have one. */
    private fun containerTypeFor(v: Validation, kind: Kind, value: String?): ContainerType? {
        val text = value?.trim().orEmpty()
        if (text.isEmpty()) return null
        if (!kind.hasContainerType()) {
            v.check(false, "containerType", "does not apply to a ${kind.label}")
            return null
        }
        val type = ContainerType.parse(text)
        v.check(type != null, "containerType", "must be one of ${ContainerType.entries.joinToString(", ") { it.wire }}")
        return type
    }

    private fun notFound(kind: Kind?, id: String) = RuediException.notFound(kind?.label ?: "element", id)

    /** Rows as elements. An instance is given the name of what it is an instance of. */
    private fun toElements(rows: List<ResultRow>, workspaceId: String, workspace: String): List<Element> {
        val assigned = assignments.of(links, rows.map { it[t.id] })
        val technologyNames = if (assigned.isEmpty()) emptyMap() else assignments.names(workspaceId)
        val instantiated = rows.mapNotNull { it[t.instanceOfId] }.distinct()
        val names = if (instantiated.isEmpty()) emptyMap() else
            t.select(t.id, t.name).where { t.id inList instantiated }.associate { it[t.id] to it[t.name] }
        return rows.map { row ->
            val technologies = assigned[row[t.id]].orEmpty()
            Element(
                id = row[t.id],
                workspace = workspace,
                kind = Kind.parse(row[t.kind])!!,
                name = row[t.instanceOfId]?.let { names[it] } ?: row[t.name],
                description = row[t.description],
                technologies = technologies,
                technology = assignments.text(technologyNames, technologies),
                containerType = row[t.containerType]?.let { ContainerType.parse(it) },
                external = row[t.external],
                parent = row[t.parentId],
                group = row[t.groupId],
                environment = row[t.environmentId],
                instances = row[t.instances],
                instanceOf = row[t.instanceOfId],
                createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
                updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
                version = row[t.version],
            )
        }
    }

    companion object {
        const val MAX_NAME = 255
        const val MAX_DESCRIPTION = 2000
        val SORTABLE = setOf("name", "external", "kind", "createdAt", "updatedAt")
        private const val NO_OWN_NAME = "cannot be set: an instance goes by the name of what it is an instance of"
        private const val NO_OWN_DESCRIPTION = "cannot be set: an instance has no description of its own"
    }
}
