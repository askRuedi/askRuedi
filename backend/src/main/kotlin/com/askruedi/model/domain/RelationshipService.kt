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
import com.askruedi.model.persistence.ModelElementTable
import com.askruedi.model.persistence.ModelRelationshipTable
import jakarta.enterprise.context.ApplicationScoped
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.locate
import org.jetbrains.exposed.v1.core.neq
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.security.MessageDigest
import java.time.Instant
import java.util.UUID

/** The one place the rules for relationships live. REST and MCP both go through it. */
@ApplicationScoped
class RelationshipService(private val db: Db, private val workspaces: WorkspaceService) {

    private val t = ModelRelationshipTable
    private val elements = ModelElementTable

    fun list(workspace: String, filter: RelationshipFilter, request: PageRequest): Page<Relationship> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val query = t.selectAll().where { t.workspaceId eq workspaceId }
        filter.source?.let { source -> query.andWhere { t.sourceId eq source } }
        filter.target?.let { target -> query.andWhere { t.targetId eq target } }
        filter.element?.let { element -> query.andWhere { (t.sourceId eq element) or (t.targetId eq element) } }
        filter.q?.takeIf { it.isNotBlank() }?.let { q -> query.andWhere { t.descriptionKey.locate(nameKey(q)) greater 0 } }
        filter.ids?.let { ids -> query.andWhere { t.id inList ids } }
        val total = query.count()
        val column = when (request.sortField) {
            "createdAt" -> t.createdAt
            "updatedAt" -> t.updatedAt
            else -> t.descriptionKey
        }
        val order = if (request.descending) SortOrder.DESC else SortOrder.ASC
        val items = query.orderBy(column to order, t.descriptionKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .limit(request.size).offset(request.offset)
            .map { toRelationship(it, workspace) }
        Page(items, total, request.page, request.size)
    }

    /** Every relationship of the workspace, ordered by description. */
    fun all(workspace: String): List<Relationship> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        t.selectAll().where { t.workspaceId eq workspaceId }
            .orderBy(t.descriptionKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .map { toRelationship(it, workspace) }
    }

    fun get(workspace: String, id: String): Relationship = db.tx {
        find(workspaces.idOf(workspace), workspace, id) ?: throw notFound(id)
    }

    fun create(workspace: String, new: NewRelationship): Relationship = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val description = new.description?.trim()?.ifEmpty { null }
        val technology = new.technology?.trim()?.ifEmpty { null }
        val v = Validation()
        validateText(v, description, technology)
        validateEnds(v, workspaceId, new.source, new.target)
        v.throwIfInvalid()
        requireNew(new.source, new.target, description, exceptId = null)

        val now = System.currentTimeMillis()
        val id = UUID.randomUUID().toString()
        t.insert {
            it[t.id] = id
            it[t.workspaceId] = workspaceId
            it[sourceId] = new.source
            it[targetId] = new.target
            it[t.description] = description
            it[descriptionKey] = keyOf(description)
            it[descriptionHash] = hashOf(description)
            it[t.technology] = technology
            it[createdAt] = now
            it[updatedAt] = now
            it[version] = 1
        }
        find(workspaceId, workspace, id)!!
    }

    fun update(workspace: String, id: String, change: RelationshipChange): Relationship = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val current = find(workspaceId, workspace, id) ?: throw notFound(id)
        val source = change.source ?: current.source
        val target = change.target ?: current.target
        val description = if (change.description == null) current.description else change.description.trim().ifEmpty { null }
        val technology = if (change.technology == null) current.technology else change.technology.trim().ifEmpty { null }
        val v = Validation()
        validateText(v, description, technology)
        validateEnds(v, workspaceId, source, target)
        v.throwIfInvalid()
        requireNew(source, target, description, exceptId = id)

        val changed = t.update({ (t.id eq id) and (t.version eq change.version) }) {
            it[sourceId] = source
            it[targetId] = target
            it[t.description] = description
            it[descriptionKey] = keyOf(description)
            it[descriptionHash] = hashOf(description)
            it[t.technology] = technology
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        if (changed == 0) {
            throw RuediException.stale("relationship", RuediJson.encodeToJsonElement(Relationship.serializer(), current))
        }
        find(workspaceId, workspace, id)!!
    }

    fun delete(workspace: String, id: String) = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        find(workspaceId, workspace, id) ?: throw notFound(id)
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        Unit
    }

    private fun find(workspaceId: String, workspace: String, id: String): Relationship? =
        t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }
            .map { toRelationship(it, workspace) }
            .singleOrNull()

    /** Both ends exist, are of kinds that may connect, share an environment if deployed, and neither sits inside the other. */
    private fun validateEnds(v: Validation, workspaceId: String, source: String, target: String) {
        val ends = elements.select(elements.id, elements.kind, elements.environmentId)
            .where { (elements.workspaceId eq workspaceId) and (elements.id inList listOf(source, target)) }
            .associate { it[elements.id] to (Kind.parse(it[elements.kind])!! to it[elements.environmentId]) }
        val sourceKind = ends[source]?.first
        val targetKind = ends[target]?.first
        v.check(sourceKind != null, "source", "is not an element of this workspace")
        v.check(targetKind != null, "target", "is not an element of this workspace")
        if (sourceKind == null || targetKind == null) return
        if (source == target) {
            v.check(false, "target", "must be another element than the source")
            return
        }
        if (!mayConnect(sourceKind, targetKind)) {
            v.check(false, "target", "cannot be a ${targetKind.label}: a ${sourceKind.label} has no relationships with one")
            return
        }
        if (ends[source]?.second != ends[target]?.second) {
            v.check(false, "target", "is in another deployment environment than the source")
            return
        }
        val hierarchy = hierarchyOf(workspaceId)
        v.check(
            !hierarchy.isAncestor(source, target) && !hierarchy.isAncestor(target, source),
            "target", "must not be inside the source or contain it",
        )
    }

    private fun requireNew(source: String, target: String, description: String?, exceptId: String?) {
        val hash = hashOf(description)
        val exists = t.select(t.id)
            .where { (t.sourceId eq source) and (t.targetId eq target) and (t.descriptionHash eq hash) }
            .apply { if (exceptId != null) andWhere { t.id neq exceptId } }
            .any()
        if (!exists) return
        throw RuediException(
            409, RuediException.RELATIONSHIP_EXISTS,
            "These two elements already have a relationship in this direction with this description. " +
                "Give this one another description; descriptions are compared without regard to case.",
            listOf(FieldError("description", "is already used by another relationship between these two elements")),
        )
    }

    private fun validateText(v: Validation, description: String?, technology: String?) {
        v.check((description?.length ?: 0) <= MAX_DESCRIPTION, "description", "must be at most $MAX_DESCRIPTION characters")
        v.check((technology?.length ?: 0) <= MAX_TECHNOLOGY, "technology", "must be at most $MAX_TECHNOLOGY characters")
    }

    private fun keyOf(description: String?): String = nameKey(description.orEmpty())

    private fun hashOf(description: String?): String =
        MessageDigest.getInstance("SHA-256").digest(keyOf(description).toByteArray()).joinToString("") { "%02x".format(it) }

    private fun notFound(id: String) = RuediException.notFound("relationship", id)

    private fun toRelationship(row: ResultRow, workspace: String) = Relationship(
        id = row[t.id],
        workspace = workspace,
        source = row[t.sourceId],
        target = row[t.targetId],
        description = row[t.description],
        technology = row[t.technology],
        createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
        version = row[t.version],
    )

    companion object {
        const val MAX_DESCRIPTION = 2000
        const val MAX_TECHNOLOGY = 255
        val SORTABLE = setOf("description", "createdAt", "updatedAt")
    }
}
