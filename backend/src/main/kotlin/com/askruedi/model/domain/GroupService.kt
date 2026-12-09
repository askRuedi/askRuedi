package com.askruedi.model.domain

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import com.askruedi.core.web.FieldError
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.web.RuediJson
import com.askruedi.core.web.Validation
import com.askruedi.core.workspace.BaseColour
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.persistence.ModelElementTable
import com.askruedi.model.persistence.ModelGroupTable
import jakarta.enterprise.context.ApplicationScoped
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.isNull
import org.jetbrains.exposed.v1.core.locate
import org.jetbrains.exposed.v1.core.neq
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.time.Instant
import java.util.UUID

/** The one place the rules for groups live. Which group an element is in is the element's own field. */
@ApplicationScoped
class GroupService(private val db: Db, private val workspaces: WorkspaceService) {

    private val t = ModelGroupTable
    private val elements = ModelElementTable

    /** [parent] narrows to the groups of one element; [NO_PARENT] to the workspace's own. */
    fun list(workspace: String, parent: String?, q: String?, ids: List<String>?, request: PageRequest): Page<Group> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val query = t.selectAll().where { t.workspaceId eq workspaceId }
        when {
            parent == NO_PARENT -> query.andWhere { t.parentId.isNull() }
            !parent.isNullOrBlank() -> query.andWhere { t.parentId eq parent }
        }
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
            .map { toGroup(it, workspace) }
        Page(items, total, request.page, request.size)
    }

    /** Every group of the workspace, ordered by name. */
    fun all(workspace: String): List<Group> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        t.selectAll().where { t.workspaceId eq workspaceId }
            .orderBy(t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .map { toGroup(it, workspace) }
    }

    fun get(workspace: String, id: String): Group = db.tx {
        find(workspaces.idOf(workspace), workspace, id) ?: throw notFound(id)
    }

    fun create(workspace: String, new: NewGroup): Group = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val name = new.name.trim()
        val parentId = new.parent?.takeIf { it.isNotBlank() }
        val v = Validation()
        validateName(v, name)
        if (parentId != null) {
            val kind = elements.select(elements.kind)
                .where { (elements.id eq parentId) and (elements.workspaceId eq workspaceId) }
                .map { Kind.parse(it[elements.kind])!! }
                .singleOrNull()
            when {
                kind == null -> v.check(false, "parent", "is not an element of this workspace")
                kind !in PARENT_KINDS -> v.check(
                    false, "parent",
                    "must be a ${PARENT_KINDS.joinToString(" or ") { it.label }}, not a ${kind.label}; leave it out to group people and software systems",
                )
            }
        }
        val colour = BaseColour.named(v, new.colour)
        v.throwIfInvalid()
        val scopeId = parentId ?: workspaceId
        requireFreeName(workspaceId, scopeId, name, exceptId = null)

        val now = System.currentTimeMillis()
        val id = UUID.randomUUID().toString()
        t.insert {
            it[t.id] = id
            it[t.workspaceId] = workspaceId
            it[t.parentId] = parentId
            it[t.scopeId] = scopeId
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.colour] = colour?.wire
            it[createdAt] = now
            it[updatedAt] = now
            it[version] = 1
        }
        find(workspaceId, workspace, id)!!
    }

    fun update(workspace: String, id: String, change: GroupChange): Group = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val current = find(workspaceId, workspace, id) ?: throw notFound(id)
        val name = change.name?.trim() ?: current.name
        val v = Validation()
        validateName(v, name)
        v.check(change.parent == null || change.parent == current.parent, "parent", "cannot change")
        val colour = if (change.colour == null) current.colour else BaseColour.named(v, change.colour)
        v.throwIfInvalid()
        requireFreeName(workspaceId, current.parent ?: workspaceId, name, exceptId = id)

        val changed = t.update({ (t.id eq id) and (t.version eq change.version) }) {
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.colour] = colour?.wire
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        if (changed == 0) {
            throw RuediException.stale("group", RuediJson.encodeToJsonElement(Group.serializer(), current))
        }
        find(workspaceId, workspace, id)!!
    }

    /** Deletes the group. Its members stay, ungrouped; the database clears their reference. */
    fun delete(workspace: String, id: String) = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        find(workspaceId, workspace, id) ?: throw notFound(id)
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        Unit
    }

    private fun find(workspaceId: String, workspace: String, id: String): Group? =
        t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }
            .map { toGroup(it, workspace) }
            .singleOrNull()

    private fun requireFreeName(workspaceId: String, scopeId: String, name: String, exceptId: String?) {
        val key = nameKey(name)
        val clash = t.selectAll()
            .where { (t.workspaceId eq workspaceId) and (t.scopeId eq scopeId) and (t.nameKey eq key) }
            .apply { if (exceptId != null) andWhere { t.id neq exceptId } }
            .map { it[t.name] }
            .firstOrNull() ?: return
        val where = if (scopeId == workspaceId) "This workspace" else "Its parent"
        throw RuediException(
            409, RuediException.NAME_TAKEN,
            "$where already has a group named '$clash'. Names are compared without regard to case.",
            listOf(FieldError("name", "is already used by another group")),
        )
    }

    private fun validateName(v: Validation, name: String) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
    }

    private fun notFound(id: String) = RuediException.notFound("group", id)

    private fun toGroup(row: ResultRow, workspace: String) = Group(
        id = row[t.id],
        workspace = workspace,
        parent = row[t.parentId],
        name = row[t.name],
        colour = row[t.colour]?.let { BaseColour.parse(it) },
        createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
        version = row[t.version],
    )

    companion object {
        const val MAX_NAME = 255

        /** As the `parent` of a list: only groups of the workspace itself. */
        const val NO_PARENT = "none"

        /** The kinds whose children can be grouped. */
        val PARENT_KINDS = setOf(Kind.SOFTWARE_SYSTEM, Kind.CONTAINER)
        val SORTABLE = setOf("name", "createdAt", "updatedAt")
    }
}
