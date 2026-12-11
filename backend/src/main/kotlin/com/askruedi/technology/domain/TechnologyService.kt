package com.askruedi.technology.domain

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import com.askruedi.core.web.FieldError
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.web.RuediJson
import com.askruedi.core.web.Validation
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.technology.persistence.TechnologyTable
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.inject.Instance
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.net.URI
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

/**
 * The one place the rules for the technology catalogue live. REST and MCP both go through it, and
 * so does Model when an element or a relationship is given technologies.
 */
@ApplicationScoped
class TechnologyService(
    private val db: Db,
    private val workspaces: WorkspaceService,
    private val users: Instance<TechnologyUsers>,
    private val icons: TechnologyIcons,
) {

    private val t = TechnologyTable
    private val texts = ListSerializer(String.serializer())

    // shortcut: a list reads the whole catalogue and narrows it here, so that aliases are searched and
    // usage is sorted by the same code on every database; page in SQL once catalogues reach thousands.
    fun list(workspace: String, filter: TechnologyFilter, request: PageRequest): Page<Technology> {
        val v = Validation()
        val category = filter.category?.let { parse(v, "category", it, Category.entries) { c -> c.wire } }
        val lifecycle = filter.lifecycle?.let { parse(v, "lifecycle", it, Lifecycle.entries) { l -> l.wire } }
        val radar = filter.radar?.let { parse(v, "radar", it, Radar.entries) { r -> r.wire } }
        v.throwIfInvalid()
        val needle = filter.q?.takeIf { it.isNotBlank() }?.let(::nameKey)
        val found = all(workspace).filter { technology ->
            (filter.ids == null || technology.id in filter.ids) &&
                (category == null || technology.category == category) &&
                (lifecycle == null || technology.lifecycle == lifecycle) &&
                (radar == null || technology.radar == radar) &&
                (filter.inUse == null || (technology.elements + technology.relationships > 0) == filter.inUse) &&
                (needle == null || (technology.aliases + technology.name).any { nameKey(it).contains(needle) })
        }
        val by: Comparator<Technology> = when (request.sortField) {
            "category" -> compareBy { it.category?.ordinal ?: Int.MAX_VALUE }
            "lifecycle" -> compareBy { it.lifecycle.ordinal }
            "radar" -> compareBy { it.radar.ordinal }
            "elements" -> compareBy { it.elements }
            "relationships" -> compareBy { it.relationships }
            "createdAt" -> compareBy { it.createdAt }
            "updatedAt" -> compareBy { it.updatedAt }
            else -> compareBy { nameKey(it.name) }
        }
        val sorted = found.sortedWith((if (request.descending) by.reversed() else by).thenBy { nameKey(it.name) })
        return Page(sorted.drop(request.offset.toInt()).take(request.size), found.size.toLong(), request.page, request.size)
    }

    /** The whole catalogue of the workspace, ordered by name. */
    fun all(workspace: String): List<Technology> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        read(workspaceId, workspace).sortedBy { nameKey(it.name) }
    }

    fun get(workspace: String, id: String): Technology = db.tx {
        find(workspaces.idOf(workspace), workspace, id) ?: throw notFound(id)
    }

    fun create(workspace: String, new: TechnologyFields): Technology = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val id = insert(workspaceId, validated(Validation(), workspaceId, null, new, exceptId = null))
        find(workspaceId, workspace, id)!!
    }

    /** Changes the fields given. The id stays, so everything that has the technology follows a new name. */
    fun update(workspace: String, id: String, version: Int, change: TechnologyFields): Technology {
        var before: String? = null
        val after = db.tx {
            val workspaceId = workspaces.lockForWrite(workspace)
            val current = find(workspaceId, workspace, id) ?: throw notFound(id)
            before = current.icon
            val row = validated(Validation(), workspaceId, current, change, exceptId = id)
            store(id, version, row, current)
            find(workspaceId, workspace, id)!!
        }
        // Only once the change is stored: an uploaded icon it let go of is removed if nothing else has it.
        if (before != after.icon) icons.discard(workspace, listOf(before))
        return after
    }

    /**
     * The starters to suggest in this workspace: those [q] finds (all of them without [q]) that
     * the catalogue does not have yet. A starter is there already when a technology was added
     * from it, has its name, or is the only one with its name as an alias.
     */
    fun starters(workspace: String, q: String?): List<Starter> {
        val catalogue = all(workspace)
        return ranked(STARTERS.filter { represented(it, catalogue) == null }, q, { it.name }) { it.aliases + it.keywords }
    }

    /**
     * Adds the starter [key] to the workspace as an ordinary technology with its name, category,
     * icon, description, website and aliases; lifecycle unknown and radar unclassified, as for any
     * new one. When the catalogue has it already, that technology is the answer, untouched.
     * The second value says whether one was made. Two calls at once give one technology.
     */
    fun addStarter(workspace: String, key: String): Pair<Technology, Boolean> = db.tx {
        val starter = STARTERS.firstOrNull { it.key == key } ?: throw RuediException.notFound("technology starter", key)
        val workspaceId = workspaces.lockForWrite(workspace)
        represented(starter, read(workspaceId, workspace))?.let { return@tx it to false }
        val id = insert(
            workspaceId,
            Row(
                starter.name, starter.description, starter.category, icon = starter.icon, website = starter.website,
                aliases = starter.aliases, starter = starter.key,
            ),
        )
        find(workspaceId, workspace, id)!! to true
    }

    /** The technology of [catalogue] that is [starter] already, if one is, without doubt. An alias that several share settles nothing. */
    private fun represented(starter: Starter, catalogue: List<Technology>): Technology? {
        val key = nameKey(starter.name)
        return catalogue.firstOrNull { it.starter == starter.key }
            ?: catalogue.firstOrNull { nameKey(it.name) == key }
            ?: catalogue.filter { t -> t.aliases.any { nameKey(it) == key } }.singleOrNull()
    }

    private fun store(id: String, version: Int, row: Row, current: Technology) {
        val changed = t.update({ (t.id eq id) and (t.version eq version) }) {
            it[name] = row.name
            it[nameKey] = nameKey(row.name)
            it[description] = row.description
            it[category] = row.category?.wire
            it[lifecycle] = row.lifecycle.wire
            it[radar] = row.radar.wire
            it[icon] = row.icon
            it[website] = row.website
            it[aliases] = RuediJson.encodeToString(texts, row.aliases)
            it[tags] = RuediJson.encodeToString(texts, row.tags)
            it[notes] = row.notes
            it[radarRationale] = row.radarRationale
            it[reviewDate] = row.reviewDate
            it[updatedAt] = System.currentTimeMillis()
            it[t.version] = version + 1
        }
        if (changed == 0) throw RuediException.stale("technology", RuediJson.encodeToJsonElement(Technology.serializer(), current))
    }

    /** Every element and relationship of the workspace with the technologies it has: what all usage figures are counted from. */
    fun owners(workspace: String): List<TechnologyOwner> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        users.flatMap { it.owners(workspaceId) }
    }

    /**
     * Merges [sourceIds] into [targetId]: every owner of a source gets the target in its place, once,
     * and the sources leave the catalogue. All of it or nothing. The target keeps its own metadata;
     * [fields] changes it in the same step, which is how a caller settles a conflict, and [aliases]
     * adds the sources' names and aliases to the target's aliases. With [dryRun] nothing changes and
     * the answer says what would. [version] is the target's, checked when given.
     */
    fun merge(
        workspace: String, targetId: String, sourceIds: List<String>, version: Int?, fields: TechnologyFields?, aliases: Boolean,
        dryRun: Boolean,
    ): TechnologyMerge {
        val merge = mergeInTx(workspace, targetId, sourceIds, version, fields, aliases, dryRun)
        // What the merge changed is stored: uploaded icons that nothing has any more go now.
        if (merge.second.isNotEmpty()) icons.discard(workspace, merge.second)
        return merge.first
    }

    /** The merge, and the icons it may have let go of. */
    private fun mergeInTx(
        workspace: String, targetId: String, sourceIds: List<String>, version: Int?, fields: TechnologyFields?, aliases: Boolean,
        dryRun: Boolean,
    ): Pair<TechnologyMerge, List<String?>> = db.tx {
        val workspaceId = if (dryRun) workspaces.idOf(workspace) else workspaces.lockForWrite(workspace)
        val all = read(workspaceId, workspace).associateBy { it.id }
        val target = all[targetId] ?: throw notFound(targetId)
        val v = Validation()
        val unknown = sourceIds.filterNot { it in all }
        v.check(sourceIds.isNotEmpty(), "sources", "must name at least one technology to merge into ${target.name}")
        v.check(targetId !in sourceIds, "sources", "cannot contain the technology that stays")
        v.check(sourceIds.distinct().size == sourceIds.size, "sources", "must name each technology once")
        v.check(unknown.isEmpty(), "sources", "must be ids of technologies of this workspace; these are not: ${unknown.joinToString(", ")}")
        v.throwIfInvalid()
        val sources = sourceIds.map(all::getValue)
        val set = sourceIds.toSet()
        val affected = users.flatMap { it.owners(workspaceId) }.filter { owner -> owner.technologies.any { it in set } }
        val sourceAssignments = affected.sumOf { owner -> owner.technologies.count { it in set } }
        val gaining = affected.count { targetId !in it.technologies }
        val preview = TechnologyMerge(
            target, sources, sourceAssignments, affected.size, sourceAssignments - gaining,
            target.elements + target.relationships + gaining, conflicts(target, sources), merged = false,
        )
        if (dryRun) return@tx preview to emptyList()
        if (version != null && version != target.version) {
            throw RuediException.stale("technology", RuediJson.encodeToJsonElement(Technology.serializer(), target))
        }

        users.forEach { it.replace(workspaceId, set, targetId) }
        // The foreign keys of the assignments refuse this if anything still had a source.
        t.deleteWhere { (t.workspaceId eq workspaceId) and (t.id inList sourceIds) }
        if (fields != null || aliases) {
            val change = fields ?: TechnologyFields()
            val named = if (aliases) (change.aliases ?: target.aliases) + sources.flatMap { listOf(it.name) + it.aliases } else change.aliases
            store(targetId, target.version, validated(Validation(), workspaceId, target, change.copy(aliases = named), exceptId = targetId), target)
        }
        preview.copy(target = find(workspaceId, workspace, targetId)!!, merged = true) to (sources.map { it.icon } + target.icon)
    }

    /** The fields in which a source says something, and something else than the target. What says nothing (unknown, unclassified, empty) is no conflict. */
    private fun conflicts(target: Technology, sources: List<Technology>): List<MergeConflict> {
        val fields: List<Pair<String, (Technology) -> String?>> = listOf(
            "category" to { it.category?.wire },
            "lifecycle" to { it.lifecycle.takeIf { l -> l != Lifecycle.UNKNOWN }?.wire },
            "radar" to { it.radar.takeIf { r -> r != Radar.UNCLASSIFIED }?.wire },
            "description" to { it.description },
            "website" to { it.website },
            "icon" to { it.icon },
            "radarRationale" to { it.radarRationale },
            "reviewDate" to { it.reviewDate },
            "notes" to { it.notes },
        )
        return fields.mapNotNull { (field, of) ->
            val kept = of(target)
            val other = sources.mapNotNull { source -> of(source)?.takeIf { it != kept }?.let { MergeValue(source.id, source.name, it) } }
            if (other.isEmpty()) null else MergeConflict(field, kept, other)
        }
    }

    /** Deletes a technology nothing has. One that is assigned is refused: take it off its elements and relationships first. */
    fun delete(workspace: String, id: String) {
        icons.discard(workspace, listOf(deleteInTx(workspace, id)))
    }

    /** Deletes it and answers the icon it had. */
    private fun deleteInTx(workspace: String, id: String): String? = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val current = find(workspaceId, workspace, id) ?: throw notFound(id)
        if (current.elements + current.relationships > 0) {
            throw RuediException(
                409, RuediException.TECHNOLOGY_IN_USE,
                "${current.name} is assigned to ${current.elements} element(s) and ${current.relationships} relationship(s). " +
                    "Remove it from them first; a technology that is no longer wanted can be set to retired instead.",
            )
        }
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        current.icon
    }

    /** Those of [ids] that are not technologies of this workspace. For the modules that assign them. */
    fun unknown(workspaceId: String, ids: List<String>): List<String> = db.tx {
        if (ids.isEmpty()) return@tx emptyList()
        val known = t.select(t.id).where { t.workspaceId eq workspaceId }.mapTo(hashSetOf()) { it[t.id] }
        ids.filterNot { it in known }
    }

    /** The name of every technology of the workspace, by id. */
    fun names(workspaceId: String): Map<String, String> = db.tx {
        t.select(t.id, t.name).where { t.workspaceId eq workspaceId }.associate { it[t.id] to it[t.name] }
    }

    /**
     * The ids for [names], in their order: a technology with that name, else the one technology with
     * that alias, else, with [create], a new one of that name. An alias of several is refused, and
     * so is an unknown name without [create]. Reports to [v] under [field]; null when it did.
     */
    fun resolve(v: Validation, field: String, workspaceId: String, names: List<String>, create: Boolean): List<String>? = db.tx {
        val rows = t.selectAll().where { t.workspaceId eq workspaceId }.toList()
        val byName = rows.associate { it[t.nameKey] to it[t.id] }.toMutableMap()
        var ok = true
        val ids = names.map { name ->
            val key = nameKey(name)
            byName[key]?.let { return@map it }
            val aliased = rows.filter { row -> RuediJson.decodeFromString(texts, row[t.aliases]).any { nameKey(it) == key } }
            when {
                aliased.size == 1 -> aliased.single()[t.id]
                aliased.size > 1 -> {
                    v.check(false, field, "'$name' is an alias of ${aliased.joinToString(" and ") { it[t.name] }}; name the one that is meant, or give its id")
                    ok = false
                    ""
                }
                !create -> {
                    v.check(false, field, "'$name' is not a technology of this workspace")
                    ok = false
                    ""
                }
                else -> {
                    val check = Validation().also { validateName(it, name) }
                    try {
                        check.throwIfInvalid()
                    } catch (e: RuediException) {
                        v.check(false, field, "'$name': ${e.errors.joinToString("; ") { it.message }}")
                        ok = false
                        return@map ""
                    }
                    insert(workspaceId, Row(name)).also { byName[key] = it }
                }
            }
        }
        ids.takeIf { ok }?.distinct()
    }

    private data class Row(
        val name: String,
        val description: String? = null,
        val category: Category? = null,
        val lifecycle: Lifecycle = Lifecycle.UNKNOWN,
        val radar: Radar = Radar.UNCLASSIFIED,
        val icon: String? = null,
        val website: String? = null,
        val aliases: List<String> = emptyList(),
        val tags: List<String> = emptyList(),
        val notes: String? = null,
        val radarRationale: String? = null,
        val reviewDate: String? = null,
        val starter: String? = null,
    )

    /** The record as it is to be stored: [current] with [f] over it. Throws when a field is not valid or the name is taken. */
    private fun validated(v: Validation, workspaceId: String, current: Technology?, f: TechnologyFields, exceptId: String?): Row {
        fun text(given: String?, old: String?) = if (given == null) old else given.trim().ifEmpty { null }
        val name = f.name?.trim() ?: current?.name.orEmpty()
        validateName(v, name)
        val description = text(f.description, current?.description)
        val notes = text(f.notes, current?.notes)
        val rationale = text(f.radarRationale, current?.radarRationale)
        v.check((description?.length ?: 0) <= MAX_TEXT, "description", "must be at most $MAX_TEXT characters")
        v.check((notes?.length ?: 0) <= MAX_TEXT, "notes", "must be at most $MAX_TEXT characters")
        v.check((rationale?.length ?: 0) <= MAX_TEXT, "radarRationale", "must be at most $MAX_TEXT characters")

        val category = when (val wire = text(f.category, current?.category?.wire)) {
            null -> null
            else -> parse(v, "category", wire, Category.entries) { it.wire }
        }
        val lifecycle = f.lifecycle?.trim()?.ifEmpty { Lifecycle.UNKNOWN.wire }
            ?.let { parse(v, "lifecycle", it, Lifecycle.entries) { l -> l.wire } } ?: current?.lifecycle ?: Lifecycle.UNKNOWN
        val radar = f.radar?.trim()?.ifEmpty { Radar.UNCLASSIFIED.wire }
            ?.let { parse(v, "radar", it, Radar.entries) { r -> r.wire } } ?: current?.radar ?: Radar.UNCLASSIFIED
        val icon = text(f.icon, current?.icon)
        v.check(
            icon == null || icon == current?.icon || icon in ICONS || IconLibrary.has(icon) || icons.has(workspaceId, icon),
            "icon",
            "must be a logo of the icon library such as ${DEVICON}postgresql, an icon uploaded to this workspace " +
                "($UPLOAD<id>), or one of ${ICONS.joinToString(", ")}",
        )
        val website = text(f.website, current?.website)
        v.check(website == null || isWebAddress(website), "website", "must be an address that starts with http:// or https://")
        val reviewDate = text(f.reviewDate, current?.reviewDate)
        v.check(
            reviewDate == null || runCatching { LocalDate.parse(reviewDate) }.isSuccess,
            "reviewDate", "must be a date such as 2027-06-30",
        )
        val aliases = labels(v, "aliases", f.aliases, current?.aliases).filterNot { nameKey(it) == nameKey(name) }
        val tags = labels(v, "tags", f.tags, current?.tags)
        v.throwIfInvalid()

        val key = nameKey(name)
        val clash = t.select(t.id, t.name).where { (t.workspaceId eq workspaceId) and (t.nameKey eq key) }
            .firstOrNull { it[t.id] != exceptId }
        if (clash != null) {
            throw RuediException(
                409, RuediException.NAME_TAKEN,
                "This workspace already has a technology named '${clash[t.name]}'. Names are compared without regard to case.",
                listOf(FieldError("name", "is already used by another technology")),
            )
        }
        return Row(name, description, category, lifecycle, radar, icon, website, aliases, tags, notes, rationale, reviewDate, current?.starter)
    }

    private fun validateName(v: Validation, name: String) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
        v.check(',' !in name, "name", "cannot contain a comma: a comma separates technologies")
    }

    /** Aliases or tags: trimmed, without the empty ones, each once without regard to case. */
    private fun labels(v: Validation, field: String, given: List<String>?, old: List<String>?): List<String> {
        val labels = (given ?: old.orEmpty()).map { it.trim() }.filter { it.isNotEmpty() }.distinctBy { nameKey(it) }
        v.check(labels.size <= MAX_LABELS, field, "can be at most $MAX_LABELS")
        v.check(labels.all { it.length <= MAX_NAME && ',' !in it }, field, "must each be at most $MAX_NAME characters and have no comma")
        return labels
    }

    private fun <E : Enum<E>> parse(v: Validation, field: String, wire: String, all: List<E>, wireOf: (E) -> String): E? {
        val found = all.firstOrNull { wireOf(it) == wire.trim() }
        v.check(found != null, field, "must be one of ${all.joinToString(", ", transform = wireOf)}")
        return found
    }

    private fun isWebAddress(text: String): Boolean = text.length <= MAX_TEXT && runCatching {
        val uri = URI(text)
        (uri.scheme == "http" || uri.scheme == "https") && !uri.host.isNullOrEmpty()
    }.getOrDefault(false)

    private fun insert(workspaceId: String, row: Row): String {
        val now = System.currentTimeMillis()
        val id = UUID.randomUUID().toString()
        t.insert {
            it[t.id] = id
            it[t.workspaceId] = workspaceId
            it[name] = row.name
            it[nameKey] = nameKey(row.name)
            it[description] = row.description
            it[category] = row.category?.wire
            it[lifecycle] = row.lifecycle.wire
            it[radar] = row.radar.wire
            it[icon] = row.icon
            it[website] = row.website
            it[aliases] = RuediJson.encodeToString(texts, row.aliases)
            it[tags] = RuediJson.encodeToString(texts, row.tags)
            it[notes] = row.notes
            it[radarRationale] = row.radarRationale
            it[reviewDate] = row.reviewDate
            it[starter] = row.starter
            it[createdAt] = now
            it[updatedAt] = now
            it[version] = 1
        }
        return id
    }

    private fun find(workspaceId: String, workspace: String, id: String): Technology? =
        read(workspaceId, workspace).firstOrNull { it.id == id }

    private fun read(workspaceId: String, workspace: String): List<Technology> {
        val usage = HashMap<String, Usage>()
        for (user in users) {
            for ((id, u) in user.usage(workspaceId)) {
                usage.merge(id, u) { a, b -> Usage(a.elements + b.elements, a.relationships + b.relationships) }
            }
        }
        return t.selectAll().where { t.workspaceId eq workspaceId }.map { toTechnology(it, workspace, usage[it[t.id]] ?: Usage()) }
    }

    private fun notFound(id: String) = RuediException.notFound("technology", id)

    private fun toTechnology(row: ResultRow, workspace: String, usage: Usage) = Technology(
        id = row[t.id],
        workspace = workspace,
        name = row[t.name],
        description = row[t.description],
        category = row[t.category]?.let { wire -> Category.entries.first { it.wire == wire } },
        lifecycle = Lifecycle.entries.first { it.wire == row[t.lifecycle] },
        radar = Radar.entries.first { it.wire == row[t.radar] },
        icon = row[t.icon],
        starter = row[t.starter],
        website = row[t.website],
        aliases = RuediJson.decodeFromString(texts, row[t.aliases]),
        tags = RuediJson.decodeFromString(texts, row[t.tags]),
        notes = row[t.notes],
        radarRationale = row[t.radarRationale],
        reviewDate = row[t.reviewDate],
        elements = usage.elements,
        relationships = usage.relationships,
        createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
        version = row[t.version],
    )

    companion object {
        const val MAX_NAME = 255
        const val MAX_TEXT = 2000
        const val MAX_LABELS = 50
        val SORTABLE = setOf("name", "category", "lifecycle", "radar", "elements", "relationships", "createdAt", "updatedAt")
    }
}
