package com.askruedi.model.domain

import com.askruedi.core.text.nameKey
import com.askruedi.core.web.Validation
import com.askruedi.model.persistence.ModelElementTable
import com.askruedi.model.persistence.ModelElementTechnologyTable
import com.askruedi.model.persistence.ModelRelationshipTable
import com.askruedi.model.persistence.ModelRelationshipTechnologyTable
import com.askruedi.model.persistence.TechnologyLinks
import com.askruedi.technology.domain.OwnerSystem
import com.askruedi.technology.domain.TechnologyOwner
import com.askruedi.technology.domain.TechnologyService
import com.askruedi.technology.domain.TechnologyUsers
import com.askruedi.technology.domain.Usage
import com.askruedi.technology.domain.technologyNames
import jakarta.enterprise.context.ApplicationScoped
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.inSubQuery
import org.jetbrains.exposed.v1.jdbc.batchInsert
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update

/**
 * The technologies of elements and relationships: an ordered list of ids from the workspace's
 * catalogue, each at most once. The services of both call it inside their own transactions.
 */
@ApplicationScoped
class TechnologyAssignments(private val technologies: TechnologyService) : TechnologyUsers {

    /** The technology ids of each of [ownerIds] that has any, in their order. */
    internal fun of(links: TechnologyLinks, ownerIds: List<String>): Map<String, List<String>> =
        ownerIds.chunked(500).flatMap { slice ->
            links.selectAll().where { links.ownerId inList slice }.orderBy(links.ordinal to SortOrder.ASC)
                .map { it[links.ownerId] to it[links.technologyId] }
        }.groupBy({ it.first }, { it.second })

    /** The names of [ids] as one text, "Kotlin, Quarkus": how a technology was written before the catalogue. */
    internal fun text(names: Map<String, String>, ids: List<String>): String? =
        ids.mapNotNull(names::get).joinToString(", ").ifEmpty { null }

    fun names(workspaceId: String): Map<String, String> = technologies.names(workspaceId)

    /**
     * The list an owner is to have. [ids] is the list itself. [text] is the older way to say it, names
     * with commas between them: each is looked up without regard to case and added to the catalogue
     * when it is new. Neither leaves [current] as it is. Given both, they must say the same, or one
     * of them must be what was read: then the other is the change. Anything else is reported to [v].
     */
    internal fun wanted(v: Validation, workspaceId: String, current: List<String>, ids: List<String>?, text: String?): List<String> {
        if (ids == null && text == null) return current
        if (ids != null) {
            val unknown = technologies.unknown(workspaceId, ids)
            v.check(ids.distinct().size == ids.size, "technologies", "must name each technology once")
            v.check(unknown.isEmpty(), "technologies", "must be ids of technologies of this workspace; these are not: ${unknown.joinToString(", ")}")
            if (unknown.isNotEmpty() || ids.distinct().size != ids.size) return current
            if (text == null) return ids
        }
        val written = technologyNames(text)
        if (ids != null) {
            val names = technologies.names(workspaceId)
            fun keys(list: List<String>) = list.map { nameKey(names.getValue(it)) }
            val keys = written.map(::nameKey)
            if (keys == keys(ids) || keys == keys(current)) return ids
            if (ids != current) {
                v.check(false, "technology", "names other technologies than `technologies` does; send `technologies` alone")
                return current
            }
        }
        return technologies.resolve(v, "technology", workspaceId, written, create = true) ?: current
    }

    internal fun write(links: TechnologyLinks, ownerId: String, ids: List<String>) {
        links.deleteWhere { links.ownerId eq ownerId }
        links.batchInsert(ids.withIndex()) { (index, id) ->
            this[links.ownerId] = ownerId
            this[links.technologyId] = id
            this[links.ordinal] = index
        }
    }

    override fun usage(workspaceId: String): Map<String, Usage> {
        fun count(links: TechnologyLinks, owners: org.jetbrains.exposed.v1.jdbc.Query): Map<String, Int> =
            links.select(links.technologyId).where { links.ownerId inSubQuery owners }
                .groupingBy { it[links.technologyId] }.eachCount()
        val e = ModelElementTable
        val r = ModelRelationshipTable
        val elements = count(ModelElementTechnologyTable, e.select(e.id).where { e.workspaceId eq workspaceId })
        val relationships = count(ModelRelationshipTechnologyTable, r.select(r.id).where { r.workspaceId eq workspaceId })
        return (elements.keys + relationships.keys).associateWith { Usage(elements[it] ?: 0, relationships[it] ?: 0) }
    }

    override fun owners(workspaceId: String): List<TechnologyOwner> {
        val e = ModelElementTable
        val r = ModelRelationshipTable
        val elements = e.selectAll().where { e.workspaceId eq workspaceId }.orderBy(e.createdAt to SortOrder.ASC, e.id to SortOrder.ASC).toList()
        val byId = elements.associateBy { it[e.id] }
        // An instance has no name of its own.
        fun name(row: ResultRow): String = row[e.instanceOfId]?.let(byId::get)?.get(e.name) ?: row[e.name]
        fun above(id: String): List<ResultRow> = generateSequence(byId[id]) { it[e.parentId]?.let(byId::get) }.toList()
        fun systems(id: String) = above(id).filter { it[e.kind] == Kind.SOFTWARE_SYSTEM.wire }.map { OwnerSystem(it[e.id], it[e.name]) }
        val ofElements = of(ModelElementTechnologyTable, elements.map { it[e.id] })
        val relationships = r.selectAll().where { r.workspaceId eq workspaceId }.orderBy(r.createdAt to SortOrder.ASC, r.id to SortOrder.ASC).toList()
        val ofRelationships = of(ModelRelationshipTechnologyTable, relationships.map { it[r.id] })
        // C4 gives a person and an external system no technology: they are owners only if one was assigned anyway.
        fun without(row: ResultRow) = row[e.kind] == Kind.PERSON.wire || (row[e.kind] == Kind.SOFTWARE_SYSTEM.wire && row[e.external] == true)
        return elements.filter { !without(it) || it[e.id] in ofElements }.map { row ->
            val id = row[e.id]
            TechnologyOwner(
                id, "element", row[e.kind], name(row), above(id).drop(1).reversed().joinToString(" / ", transform = ::name).ifEmpty { null },
                systems(id), ofElements[id].orEmpty(),
            )
        } + relationships.map { row ->
            val ends = listOf(row[r.sourceId], row[r.targetId])
            TechnologyOwner(
                row[r.id], "relationship", "relationship", ends.joinToString(" → ") { byId[it]?.let(::name) ?: "?" }, row[r.description],
                ends.flatMap(::systems).distinct(), ofRelationships[row[r.id]].orEmpty(),
            )
        }
    }

    override fun replace(workspaceId: String, sources: Set<String>, target: String) {
        val e = ModelElementTable
        val r = ModelRelationshipTable
        val now = System.currentTimeMillis()
        fun redirect(links: TechnologyLinks, owners: List<String>, touch: (String) -> Unit) {
            val having = owners.chunked(500).flatMap { slice ->
                links.select(links.ownerId).where { (links.ownerId inList slice) and (links.technologyId inList sources) }.map { it[links.ownerId] }
            }.distinct()
            for ((owner, ids) in of(links, having)) {
                write(links, owner, ids.map { if (it in sources) target else it }.distinct())
                // The owner has changed: whoever still holds its old version is told so when they save.
                touch(owner)
            }
        }
        val elements = e.select(e.id, e.version).where { e.workspaceId eq workspaceId }.associate { it[e.id] to it[e.version] }
        redirect(ModelElementTechnologyTable, elements.keys.toList()) { id ->
            e.update({ e.id eq id }) {
                it[e.version] = elements.getValue(id) + 1
                it[e.updatedAt] = now
            }
        }
        val relationships = r.select(r.id, r.version).where { r.workspaceId eq workspaceId }.associate { it[r.id] to it[r.version] }
        redirect(ModelRelationshipTechnologyTable, relationships.keys.toList()) { id ->
            r.update({ r.id eq id }) {
                it[r.version] = relationships.getValue(id) + 1
                it[r.updatedAt] = now
            }
        }
    }
}
