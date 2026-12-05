package com.askruedi.model.domain

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.web.RuediJson
import com.askruedi.core.web.Validation
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.persistence.ModelElementTable
import jakarta.enterprise.context.ApplicationScoped
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.locate
import org.jetbrains.exposed.v1.core.neq
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.time.Instant
import java.util.UUID

/** The one place the model's rules live. REST and MCP both go through it. */
@ApplicationScoped
class ElementService(private val db: Db, private val workspaces: WorkspaceService) {

    private val t = ModelElementTable

    fun list(
        workspace: String,
        kind: Kind?,
        request: PageRequest,
        q: String? = null,
        ids: List<String>? = null,
        location: Location? = null,
    ): Page<Element> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val query = t.selectAll().where { t.workspaceId eq workspaceId }
        if (kind != null) query.andWhere { t.kind eq kind.wire }
        if (location != null) query.andWhere { t.location eq location.wire }
        if (!q.isNullOrBlank()) query.andWhere { t.nameKey.locate(nameKey(q)) greater 0 }
        if (ids != null) query.andWhere { t.id inList ids }
        val total = query.count()
        val column = when (request.sortField) {
            "location" -> t.location
            "kind" -> t.kind
            "createdAt" -> t.createdAt
            "updatedAt" -> t.updatedAt
            else -> t.nameKey
        }
        val order = if (request.descending) SortOrder.DESC else SortOrder.ASC
        val items = query.orderBy(column to order, t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .limit(request.size).offset(request.offset)
            .map { toElement(it, workspace) }
        Page(items, total, request.page, request.size)
    }

    /** Every element of the workspace, people first, each kind ordered by name. */
    fun all(workspace: String): List<Element> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        t.selectAll().where { t.workspaceId eq workspaceId }
            .orderBy(t.kind to SortOrder.ASC, t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .map { toElement(it, workspace) }
    }

    fun get(workspace: String, id: String, kind: Kind? = null): Element = db.tx {
        find(workspaces.idOf(workspace), workspace, id, kind) ?: throw notFound(kind, id)
    }

    fun create(workspace: String, new: NewElement): Element {
        val name = new.name.trim()
        val description = new.description?.trim()?.ifEmpty { null }
        Validation().also { validate(it, name, description) }.throwIfInvalid()
        return db.tx {
            val workspaceId = workspaces.idOf(workspace)
            requireFreeName(workspaceId, new.kind, name, exceptId = null)
            val now = System.currentTimeMillis()
            val id = UUID.randomUUID().toString()
            t.insert {
                it[t.id] = id
                it[t.workspaceId] = workspaceId
                it[kind] = new.kind.wire
                it[t.name] = name
                it[nameKey] = nameKey(name)
                it[t.description] = description
                it[location] = new.location.wire
                it[createdAt] = now
                it[updatedAt] = now
                it[version] = 1
            }
            find(workspaceId, workspace, id, null)!!
        }
    }

    fun update(workspace: String, id: String, change: ElementChange, kind: Kind? = null): Element = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val current = find(workspaceId, workspace, id, kind) ?: throw notFound(kind, id)
        val name = change.name?.trim() ?: current.name
        val description = if (change.description == null) current.description else change.description.trim().ifEmpty { null }
        val location = change.location ?: current.location
        Validation().also { validate(it, name, description) }.throwIfInvalid()
        requireFreeName(workspaceId, current.kind, name, exceptId = id)

        val changed = t.update({ (t.id eq id) and (t.version eq change.version) }) {
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.description] = description
            it[t.location] = location.wire
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        if (changed == 0) {
            throw RuediException.stale(current.kind.label, RuediJson.encodeToJsonElement(Element.serializer(), current))
        }
        find(workspaceId, workspace, id, null)!!
    }

    fun delete(workspace: String, id: String, kind: Kind? = null) = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        find(workspaceId, workspace, id, kind) ?: throw notFound(kind, id)
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        Unit
    }

    private fun find(workspaceId: String, workspace: String, id: String, kind: Kind?): Element? =
        t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }
            .map { toElement(it, workspace) }
            .singleOrNull()
            ?.takeIf { kind == null || it.kind == kind }

    private fun requireFreeName(workspaceId: String, kind: Kind, name: String, exceptId: String?) {
        val key = nameKey(name)
        val clash = t.selectAll()
            .where { (t.workspaceId eq workspaceId) and (t.kind eq kind.wire) and (t.nameKey eq key) }
            .apply { if (exceptId != null) andWhere { t.id neq exceptId } }
            .map { it[t.name] }
            .firstOrNull() ?: return
        throw RuediException(
            409, RuediException.NAME_TAKEN,
            "This workspace already has a ${kind.label} named '$clash'. Names are compared without regard to case.",
            listOf(com.askruedi.core.web.FieldError("name", "is already used by another ${kind.label}")),
        )
    }

    private fun validate(v: Validation, name: String, description: String?) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
        v.check((description?.length ?: 0) <= MAX_DESCRIPTION, "description", "must be at most $MAX_DESCRIPTION characters")
    }

    private fun notFound(kind: Kind?, id: String) = RuediException.notFound(kind?.label ?: "element", id)

    private fun toElement(row: ResultRow, workspace: String) = Element(
        id = row[t.id],
        workspace = workspace,
        kind = Kind.parse(row[t.kind])!!,
        name = row[t.name],
        description = row[t.description],
        location = Location.parse(row[t.location])!!,
        createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
        version = row[t.version],
    )

    companion object {
        const val MAX_NAME = 255
        const val MAX_DESCRIPTION = 2000
        val SORTABLE = setOf("name", "location", "kind", "createdAt", "updatedAt")
    }
}
