package com.askruedi.core.workspace

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.web.RuediJson
import com.askruedi.core.web.Validation
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.inject.Instance
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.locate
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.time.Instant
import java.util.UUID

@ApplicationScoped
class WorkspaceService(private val db: Db, private val cleanups: Instance<WorkspaceCleanup>) {

    fun list(request: PageRequest, q: String? = null, keys: List<String>? = null): Page<Workspace> = db.tx {
        val t = WorkspaceTable
        val query = t.selectAll()
        if (!q.isNullOrBlank()) {
            val needle = nameKey(q)
            query.andWhere { (t.nameKey.locate(needle) greater 0) or (t.key.locate(needle) greater 0) }
        }
        if (keys != null) query.andWhere { t.key inList keys }
        val total = query.count()
        val column = when (request.sortField) {
            "key" -> t.key
            "createdAt" -> t.createdAt
            "updatedAt" -> t.updatedAt
            else -> t.nameKey
        }
        val order = if (request.descending) SortOrder.DESC else SortOrder.ASC
        val items = query.orderBy(column to order, t.id to SortOrder.ASC)
            .limit(request.size).offset(request.offset)
            .map(::toWorkspace)
        Page(items, total, request.page, request.size)
    }

    fun get(key: String): Workspace = db.tx { find(key) ?: throw RuediException.notFound("workspace", key) }

    /** The internal id for a workspace key. Other modules use it to scope their rows. */
    fun idOf(key: String): String = get(key).id

    /**
     * The internal id for a workspace key, with the workspace locked until the caller's
     * transaction ends. Every change to a workspace's content takes this lock first, so two
     * changes that each obey the rules cannot together break them: they run one after the
     * other. SQLite writers already queue; Exposed leaves the lock out there.
     */
    fun lockForWrite(key: String): String = db.tx {
        WorkspaceTable.select(WorkspaceTable.id).where { WorkspaceTable.key eq key }.forUpdate()
            .map { it[WorkspaceTable.id] }
            .singleOrNull() ?: throw RuediException.notFound("workspace", key)
    }

    fun create(new: NewWorkspace): Workspace {
        val name = new.name.trim()
        val description = new.description?.trim()?.ifEmpty { null }
        val v = Validation()
        validate(v, name, description)
        val colour = BaseColour.named(v, new.colour) ?: BaseColour.GREEN
        val key = new.key?.trim() ?: deriveKey(name)
        v.check(KEY_PATTERN.matches(key), "key", KEY_RULE + if (new.key == null) " It could not be derived from the name, so please supply one." else "")
        v.throwIfInvalid()

        return db.tx {
            if (find(key) != null) {
                throw RuediException(
                    409, RuediException.KEY_TAKEN,
                    "A workspace with key '$key' already exists. Supply a different key.",
                    listOf(com.askruedi.core.web.FieldError("key", "is already used by another workspace")),
                    suggestion = freeKeyLike(key),
                )
            }
            val now = System.currentTimeMillis()
            val id = UUID.randomUUID().toString()
            WorkspaceTable.insert {
                it[WorkspaceTable.id] = id
                it[WorkspaceTable.key] = key
                it[WorkspaceTable.name] = name
                it[nameKey] = nameKey(name)
                it[WorkspaceTable.description] = description
                it[WorkspaceTable.colour] = colour.wire
                it[createdAt] = now
                it[updatedAt] = now
                it[version] = 1
            }
            find(key)!!
        }
    }

    fun update(key: String, change: WorkspaceChange): Workspace = db.tx {
        val current = find(key) ?: throw RuediException.notFound("workspace", key)
        val name = change.name?.trim() ?: current.name
        val description = if (change.description == null) current.description else change.description.trim().ifEmpty { null }
        val v = Validation()
        validate(v, name, description)
        val colour = BaseColour.named(v, change.colour) ?: current.colour
        v.throwIfInvalid()

        val t = WorkspaceTable
        val changed = t.update({ (t.id eq current.id) and (t.version eq change.version) }) {
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.description] = description
            it[t.colour] = colour.wire
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        if (changed == 0) {
            throw RuediException.stale("workspace", RuediJson.encodeToJsonElement(Workspace.serializer(), current))
        }
        find(key)!!
    }

    /** Deletes the workspace and, through the database, everything that belongs to it. */
    fun delete(key: String) = db.tx {
        val id = lockForWrite(key)
        cleanups.forEach { it.beforeDelete(id) }
        WorkspaceTable.deleteWhere { WorkspaceTable.id eq id }
    }

    private fun find(key: String): Workspace? =
        WorkspaceTable.selectAll().where { WorkspaceTable.key eq key }.map(::toWorkspace).singleOrNull()

    private fun freeKeyLike(key: String): String? =
        (2..99).asSequence().map { "${key.take(MAX_KEY - 3)}-$it" }.firstOrNull { find(it) == null }

    private fun validate(v: Validation, name: String, description: String?) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
        v.check((description?.length ?: 0) <= MAX_DESCRIPTION, "description", "must be at most $MAX_DESCRIPTION characters")
    }

    private fun toWorkspace(row: ResultRow) = Workspace(
        id = row[WorkspaceTable.id],
        key = row[WorkspaceTable.key],
        name = row[WorkspaceTable.name],
        description = row[WorkspaceTable.description],
        colour = BaseColour.parse(row[WorkspaceTable.colour]) ?: BaseColour.GREEN,
        createdAt = Instant.ofEpochMilli(row[WorkspaceTable.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[WorkspaceTable.updatedAt]).toString(),
        version = row[WorkspaceTable.version],
    )

    companion object {
        const val MAX_NAME = 255
        const val MAX_DESCRIPTION = 2000
        const val MAX_KEY = 64
        val SORTABLE = setOf("name", "key", "createdAt", "updatedAt")
        private val KEY_PATTERN = Regex("^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$")
        private const val KEY_RULE = "must be 2 to 64 lowercase letters, digits or hyphens, and not start or end with a hyphen."

        fun deriveKey(name: String): String = name.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-')
    }
}
