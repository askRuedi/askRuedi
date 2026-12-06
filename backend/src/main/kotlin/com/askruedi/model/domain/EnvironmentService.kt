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
import java.time.Instant
import java.util.UUID

/** The one place the rules for deployment environments live. */
@ApplicationScoped
class EnvironmentService(private val db: Db, private val workspaces: WorkspaceService) {

    private val t = ModelDeploymentEnvironmentTable
    private val elements = ModelElementTable
    private val relationships = ModelRelationshipTable

    fun list(workspace: String, q: String?, ids: List<String>?, request: PageRequest): Page<DeploymentEnvironment> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val query = t.selectAll().where { t.workspaceId eq workspaceId }
        q?.takeIf { it.isNotBlank() }?.let { text -> query.andWhere { t.nameKey.locate(nameKey(text)) greater 0 } }
        ids?.let { wanted -> query.andWhere { t.id inList wanted } }
        val total = query.count()
        val column = when (request.sortField) {
            "createdAt" -> t.createdAt
            "updatedAt" -> t.updatedAt
            else -> t.nameKey
        }
        val order = if (request.descending) SortOrder.DESC else SortOrder.ASC
        val items = query.orderBy(column to order, t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .limit(request.size).offset(request.offset)
            .map { toEnvironment(it, workspace) }
        Page(items, total, request.page, request.size)
    }

    /** Every environment of the workspace, ordered by name. */
    fun all(workspace: String): List<DeploymentEnvironment> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        t.selectAll().where { t.workspaceId eq workspaceId }
            .orderBy(t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .map { toEnvironment(it, workspace) }
    }

    fun get(workspace: String, id: String): DeploymentEnvironment = db.tx {
        find(workspaces.idOf(workspace), workspace, id) ?: throw notFound(id)
    }

    fun create(workspace: String, new: NewEnvironment): DeploymentEnvironment = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val name = new.name.trim()
        val description = new.description?.trim()?.ifEmpty { null }
        Validation().also { validate(it, name, description) }.throwIfInvalid()
        requireFreeName(workspaceId, name, exceptId = null)
        val now = System.currentTimeMillis()
        val id = UUID.randomUUID().toString()
        t.insert {
            it[t.id] = id
            it[t.workspaceId] = workspaceId
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.description] = description
            it[createdAt] = now
            it[updatedAt] = now
            it[version] = 1
        }
        find(workspaceId, workspace, id)!!
    }

    fun update(workspace: String, id: String, change: EnvironmentChange): DeploymentEnvironment = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val current = find(workspaceId, workspace, id) ?: throw notFound(id)
        val name = change.name?.trim() ?: current.name
        val description = if (change.description == null) current.description else change.description.trim().ifEmpty { null }
        Validation().also { validate(it, name, description) }.throwIfInvalid()
        requireFreeName(workspaceId, name, exceptId = id)
        val changed = t.update({ (t.id eq id) and (t.version eq change.version) }) {
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.description] = description
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        if (changed == 0) {
            throw RuediException.stale(
                "deployment environment", RuediJson.encodeToJsonElement(DeploymentEnvironment.serializer(), current),
            )
        }
        find(workspaceId, workspace, id)!!
    }

    /** Deletes the environment with every deployment element in it, and says what went with it. */
    fun delete(workspace: String, id: String): Deletion = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        find(workspaceId, workspace, id) ?: throw notFound(id)
        val inside = elements.select(elements.id, elements.kind).where { elements.environmentId eq id }
            .associate { it[elements.id] to it[elements.kind] }
        val also = mutableMapOf<String, Int>()
        also += inside.values.groupingBy { it }.eachCount()
        if (inside.isNotEmpty()) {
            val going = inside.keys.toList()
            val lines = relationships.select(relationships.id)
                .where { (relationships.sourceId inList going) or (relationships.targetId inList going) }
                .count().toInt()
            if (lines > 0) also["relationship"] = lines
            // Deepest first, so that no database has to cascade through the nesting itself.
            val hierarchy = hierarchyOf(workspaceId)
            going.groupBy { hierarchy.ancestors(it).size }.toSortedMap(reverseOrder()).values
                .forEach { level -> elements.deleteWhere { elements.id inList level } }
        }
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        Deletion(id, also)
    }

    private fun find(workspaceId: String, workspace: String, id: String): DeploymentEnvironment? =
        t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }
            .map { toEnvironment(it, workspace) }
            .singleOrNull()

    private fun requireFreeName(workspaceId: String, name: String, exceptId: String?) {
        val key = nameKey(name)
        val clash = t.selectAll()
            .where { (t.workspaceId eq workspaceId) and (t.nameKey eq key) }
            .apply { if (exceptId != null) andWhere { t.id neq exceptId } }
            .map { it[t.name] }
            .firstOrNull() ?: return
        throw RuediException(
            409, RuediException.NAME_TAKEN,
            "This workspace already has a deployment environment named '$clash'. Names are compared without regard to case.",
            listOf(FieldError("name", "is already used by another deployment environment")),
        )
    }

    private fun validate(v: Validation, name: String, description: String?) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
        v.check((description?.length ?: 0) <= MAX_DESCRIPTION, "description", "must be at most $MAX_DESCRIPTION characters")
    }

    private fun notFound(id: String) = RuediException.notFound("deployment environment", id)

    private fun toEnvironment(row: ResultRow, workspace: String) = DeploymentEnvironment(
        id = row[t.id],
        workspace = workspace,
        name = row[t.name],
        description = row[t.description],
        createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
        version = row[t.version],
    )

    companion object {
        const val MAX_NAME = 255
        const val MAX_DESCRIPTION = 2000
        val SORTABLE = setOf("name", "createdAt", "updatedAt")
    }
}
