package com.askruedi.views.domain

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import com.askruedi.core.web.FieldError
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.web.RuediJson
import com.askruedi.core.web.Validation
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.RelationshipService
import com.askruedi.views.persistence.Origin
import com.askruedi.views.persistence.ViewsViewElementTable
import com.askruedi.views.persistence.ViewsViewRelationshipTable
import com.askruedi.views.persistence.ViewsViewTable
import jakarta.enterprise.context.ApplicationScoped
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.greater
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.inSubQuery
import org.jetbrains.exposed.v1.core.locate
import org.jetbrains.exposed.v1.core.neq
import org.jetbrains.exposed.v1.core.or
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.batchInsert
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.update
import java.time.Instant
import java.util.UUID

/**
 * The one place the rules for views live. REST and MCP both go through it. Views read the model through
 * Model's services and never write its tables.
 */
@ApplicationScoped
class ViewService(
    private val db: Db,
    private val workspaces: WorkspaceService,
    private val elements: ElementService,
    private val relationships: RelationshipService,
    private val arranger: Arranger,
) {

    private val t = ViewsViewTable
    private val cards = ViewsViewElementTable
    private val sides = ViewsViewRelationshipTable

    fun list(workspace: String, filter: ViewFilter, request: PageRequest): Page<View> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        val query = t.selectAll().where { t.workspaceId eq workspaceId }
        filter.kind?.let { kind -> query.andWhere { t.kind eq kind.wire } }
        filter.scope?.let { scope -> query.andWhere { t.scopeId eq scope } }
        filter.element?.let { element ->
            val shows = cards.select(cards.viewId).where { (cards.elementId eq element) and (cards.origin neq Origin.REMOVED.wire) }
            query.andWhere { (t.scopeId eq element) or (t.id inSubQuery shows) }
        }
        filter.q?.takeIf { it.isNotBlank() }?.let { q -> query.andWhere { t.nameKey.locate(nameKey(q)) greater 0 } }
        filter.ids?.let { ids -> query.andWhere { t.id inList ids } }
        val total = query.count()
        val column = when (request.sortField) {
            "kind" -> t.kind
            "createdAt" -> t.createdAt
            "updatedAt" -> t.updatedAt
            else -> t.nameKey
        }
        val order = if (request.descending) SortOrder.DESC else SortOrder.ASC
        val items = query.orderBy(column to order, t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .limit(request.size).offset(request.offset)
            .map { toView(it, workspace) }
        Page(items, total, request.page, request.size)
    }

    /** Every view of the workspace, ordered by name. */
    fun all(workspace: String): List<View> = db.tx {
        val workspaceId = workspaces.idOf(workspace)
        t.selectAll().where { t.workspaceId eq workspaceId }
            .orderBy(t.nameKey to SortOrder.ASC, t.id to SortOrder.ASC)
            .map { toView(it, workspace) }
    }

    fun get(workspace: String, id: String): ViewDetail = db.tx {
        val row = findRow(workspaces.idOf(workspace), id) ?: throw notFound(id)
        detail(workspace, row, snapshot(workspace))
    }

    /** Makes a view and puts on it what fits, arranged: what smart add is. */
    fun create(workspace: String, new: NewView): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val name = new.name.trim()
        val description = new.description?.trim()?.ifEmpty { null }
        val model = snapshot(workspace)

        val v = Validation()
        validateText(v, name, description)
        val scope = scopeFor(v, new.kind, new.scope, model)
        v.throwIfInvalid()
        requireFree(workspaceId, nameKey(name), exceptId = null)

        val fits = ViewRules.fits(new.kind, scope, model)
        val at = arrange(fits, model)
        val now = System.currentTimeMillis()
        val id = UUID.randomUUID().toString()
        t.insert {
            it[t.id] = id
            it[t.workspaceId] = workspaceId
            it[kind] = new.kind.wire
            it[scopeId] = scope
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.description] = description
            it[createdAt] = now
            it[updatedAt] = now
            it[version] = 1
        }
        cards.batchInsert(at.entries.sortedBy { it.key }) { (element, point) ->
            this[cards.viewId] = id
            this[cards.elementId] = element
            this[cards.x] = point.x
            this[cards.y] = point.y
            this[cards.origin] = Origin.RULE.wire
        }
        detail(workspace, findRow(workspaceId, id)!!, model)
    }

    /** Changes name and description. What is on the view, and where, is not part of this and never checks the version. */
    fun update(workspace: String, id: String, change: ViewChange): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        val current = toView(row, workspace)
        val name = change.name?.trim() ?: current.name
        val description = if (change.description == null) current.description else change.description.trim().ifEmpty { null }

        val v = Validation()
        v.check(change.kind == null || change.kind == current.kind, "kind", "cannot change")
        v.check(change.scope.isNullOrBlank() || change.scope == current.scope, "scope", "cannot change")
        validateText(v, name, description)
        v.throwIfInvalid()
        requireFree(workspaceId, nameKey(name), exceptId = id)

        val changed = t.update({ (t.id eq id) and (t.version eq change.version) }) {
            it[t.name] = name
            it[nameKey] = nameKey(name)
            it[t.description] = description
            it[updatedAt] = System.currentTimeMillis()
            it[version] = change.version + 1
        }
        val model = snapshot(workspace)
        if (changed == 0) {
            throw RuediException.stale("view", RuediJson.encodeToJsonElement(ViewDetail.serializer(), detail(workspace, row, model)))
        }
        detail(workspace, findRow(workspaceId, id)!!, model)
    }

    /** Deletes the view and its contents. The model is untouched. */
    fun delete(workspace: String, id: String) = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        findRow(workspaceId, id) ?: throw notFound(id)
        t.deleteWhere { (t.id eq id) and (t.workspaceId eq workspaceId) }
        Unit
    }

    private fun findRow(workspaceId: String, id: String): ResultRow? =
        t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }.singleOrNull()

    /** The model as the view rules see it. */
    private fun snapshot(workspace: String) = ModelSnapshot(
        elements.all(workspace).map { Node(it.id, it.kind, it.parent) },
        relationships.all(workspace).map { Link(it.id, it.source, it.target) },
    )

    /**
     * The view in full: its stored fields and cards with the lines the model gives them today. Every call
     * that returns a view builds it here, so that they all answer alike.
     */
    private fun detail(workspace: String, row: ResultRow, model: ModelSnapshot): ViewDetail {
        val id = row[t.id]
        val placed = cards.selectAll().where { (cards.viewId eq id) and (cards.origin neq Origin.REMOVED.wire) }
            .map { ViewElement(it[cards.elementId], it[cards.x] ?: 0, it[cards.y] ?: 0) }
            .sortedWith(compareBy({ it.y }, { it.x }, { it.element }))
        val storedSides = sides.selectAll().where { sides.viewId eq id }.associate { stored ->
            stored[sides.relationshipId] to (stored[sides.sourceSide]?.let { Side.parse(it) } to stored[sides.targetSide]?.let { Side.parse(it) })
        }
        val view = toView(row, workspace)
        return ViewDetail(
            id = view.id,
            workspace = view.workspace,
            kind = view.kind,
            scope = view.scope,
            name = view.name,
            description = view.description,
            createdAt = view.createdAt,
            updatedAt = view.updatedAt,
            version = view.version,
            cardWidth = Arranger.CARD_WIDTH,
            cardHeight = Arranger.CARD_HEIGHT,
            elements = placed,
            lines = ViewRules.lines(placed.mapTo(linkedSetOf()) { it.element }, model, storedSides),
            pending = Pending(),
        )
    }

    /** Where each of [cardIds] goes. A card is framed by its ancestors that are not cards themselves. */
    private fun arrange(cardIds: Set<String>, model: ModelSnapshot): Map<String, Point> {
        val ordered = cardIds.sorted().map { card -> Card(card, model.ancestors(card).filter { it !in cardIds }.reversed()) }
        val lines = ViewRules.lines(cardIds, model).map { it.source to it.target }
        return arranger.arrange(ordered, lines)
    }

    /** The scope the view is to have, or null: none is wanted, or the reason is recorded in [v]. */
    private fun scopeFor(v: Validation, kind: ViewKind, scope: String?, model: ModelSnapshot): String? {
        val wanted = kind.scopeKind
        if (wanted == null) {
            v.check(scope.isNullOrBlank(), "scope", "must be empty: a ${kind.label} has no scope")
            return null
        }
        if (scope.isNullOrBlank()) {
            v.check(false, "scope", "is required: the ${wanted.label} a ${kind.label} is about")
            return null
        }
        val node = model.node(scope)
        if (node == null) {
            v.check(false, "scope", "is not an element of this workspace")
            return null
        }
        v.check(node.kind == wanted, "scope", "must be a ${wanted.label}, not a ${node.kind.label}")
        return scope.takeIf { node.kind == wanted }
    }

    private fun requireFree(workspaceId: String, key: String, exceptId: String?) {
        val clash = t.select(t.name)
            .where { (t.workspaceId eq workspaceId) and (t.nameKey eq key) }
            .apply { if (exceptId != null) andWhere { t.id neq exceptId } }
            .map { it[t.name] }
            .firstOrNull() ?: return
        throw RuediException(
            409, RuediException.NAME_TAKEN,
            "This workspace already has a view named '$clash'. Names are compared without regard to case.",
            listOf(FieldError("name", "is already used by another view")),
        )
    }

    private fun validateText(v: Validation, name: String, description: String?) {
        v.check(name.isNotEmpty(), "name", "is required")
        v.check(name.length <= MAX_NAME && nameKey(name).length <= MAX_NAME, "name", "must be at most $MAX_NAME characters")
        v.check((description?.length ?: 0) <= MAX_DESCRIPTION, "description", "must be at most $MAX_DESCRIPTION characters")
    }

    private fun notFound(id: String) = RuediException.notFound("view", id)

    private fun toView(row: ResultRow, workspace: String) = View(
        id = row[t.id],
        workspace = workspace,
        kind = ViewKind.parse(row[t.kind])!!,
        scope = row[t.scopeId],
        name = row[t.name],
        description = row[t.description],
        createdAt = Instant.ofEpochMilli(row[t.createdAt]).toString(),
        updatedAt = Instant.ofEpochMilli(row[t.updatedAt]).toString(),
        version = row[t.version],
    )

    companion object {
        const val MAX_NAME = 255
        const val MAX_DESCRIPTION = 2000
        val SORTABLE = setOf("name", "kind", "createdAt", "updatedAt")
    }
}
