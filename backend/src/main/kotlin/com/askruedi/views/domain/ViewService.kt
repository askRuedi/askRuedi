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

    /** Every view of the workspace with what is pending on it, as each view's notice reports it. */
    // shortcut: reads the cards of each view on its own, one query per view; join them when workspaces hold hundreds of views.
    fun pendingAll(workspace: String): List<Pair<View, Pending>> = db.tx {
        val model = snapshot(workspace)
        all(workspace).map { view -> view to pending(view.kind, view.scope, entries(view.id), model) }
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
        val at = layout(fits, model)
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

    /**
     * Puts elements on the view by hand, or moves cards already on it. An element already on the view moves
     * when both x and y are given; a new one is checked against the cards and the other new ones, and without
     * a position is placed where it overlaps nothing. With [moveOnly], an element not on the view is skipped.
     * Nothing is stored unless every entry is fine.
     */
    fun place(workspace: String, id: String, placements: List<Placement>, moveOnly: Boolean = false): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        val view = toView(row, workspace)
        val model = snapshot(workspace)
        val on = onView(entries(id))

        val v = Validation()
        val moves = linkedMapOf<String, Point>()
        val added = linkedMapOf<String, Point?>()
        placements.forEachIndexed { i, placement ->
            v.check(placement.x == null || placement.y != null, "elements[$i].y", "is required when x is given")
            v.check(placement.y == null || placement.x != null, "elements[$i].x", "is required when y is given")
            val at = if (placement.x != null && placement.y != null) Point(placement.x, placement.y) else null
            when (placement.element) {
                in on -> if (at != null) moves[placement.element] = at
                in added -> if (at != null) added[placement.element] = at
                else -> if (!moveOnly) {
                    val refusal = ViewRules.refusal(view.kind, view.scope, on.keys + added.keys, placement.element, model)
                    if (refusal == null) added[placement.element] = at else v.check(false, "elements[$i].element", refusal)
                }
            }
        }
        v.throwIfInvalid()

        move(id, moves)
        val positioned = added.filterValues { it != null }.mapValues { it.value!! }
        val placed = placeAmong(added.keys - positioned.keys, on + moves + positioned, model)
        store(id, added.keys, Origin.HAND, positioned + placed)
        detail(workspace, row, model)
    }

    /**
     * Takes elements off the view by hand. Each is remembered as taken off, so it is not offered again, even
     * when it comes to fit later. Elements not on the view are ignored.
     */
    fun remove(workspace: String, id: String, elements: List<String>): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        val view = toView(row, workspace)
        if (view.kind == ViewKind.SYSTEM_CONTEXT && view.scope in elements) {
            throw RuediException.invalid("ids", "cannot include the scope of a system context, which is always on it")
        }
        store(id, onView(entries(id)).keys.filter { it in elements }, Origin.REMOVED)
        detail(workspace, row, snapshot(workspace))
    }

    /** Arranges every card anew. Stored sides stay. */
    fun arrange(workspace: String, id: String): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        val model = snapshot(workspace)
        move(id, layout(onView(entries(id)).keys, model))
        detail(workspace, row, model)
    }

    /**
     * Acts on what the notice reports. Accepted additions go on by the rule, placed where they overlap
     * nothing; dismissed ones count as taken off by hand. Accepted removals and conflicts leave the view;
     * dismissed removals stay as added by hand. Conflicts cannot be dismissed.
     */
    fun catchUp(workspace: String, id: String, decisions: CatchUp): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        if (decisions.conflicts == Decision.DISMISS) {
            throw RuediException.invalid("conflicts", "cannot be dismissed: a card beside its own ancestor, or one that contains the scope, has to go")
        }
        val view = toView(row, workspace)
        val model = snapshot(workspace)
        val entries = entries(id)
        val pending = pending(view.kind, view.scope, entries, model)

        val gone = (if (decisions.remove == Decision.ACCEPT) pending.remove else emptyList()) +
            (if (decisions.conflicts == Decision.ACCEPT) pending.conflicts else emptyList())
        forget(id, gone)
        if (decisions.remove == Decision.DISMISS) store(id, pending.remove, Origin.HAND, onView(entries))
        when (decisions.add) {
            Decision.ACCEPT -> store(id, pending.add, Origin.RULE, placeAmong(pending.add, onView(entries) - gone.toSet(), model))
            Decision.DISMISS -> store(id, pending.add, Origin.REMOVED)
            null -> Unit
        }
        detail(workspace, row, model)
    }

    /**
     * Sets where the line of [relationship] attaches on this view and how it runs; whatever is null in
     * [layout] is automatic. All automatic forgets the line.
     */
    fun attach(workspace: String, id: String, relationship: String, layout: LineLayout): ViewDetail =
        attach(workspace, id, relationship, SideChange.To(layout.sourceSide, layout.sourceAt), SideChange.To(layout.targetSide, layout.targetAt), RoutingChange.To(layout.routing))

    /**
     * Changes the ends and the routing of the line of [relationship] on this view, each kept as stored or set
     * anew, in one transaction, so what is kept is what is stored when the rest is written.
     */
    fun attach(
        workspace: String,
        id: String,
        relationship: String,
        sourceSide: SideChange,
        targetSide: SideChange,
        routing: RoutingChange = RoutingChange.Keep,
    ): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        val model = snapshot(workspace)
        if (model.links.none { it.id == relationship }) throw RuediException.notFound("relationship", relationship)
        val stored = sides.selectAll().where { (sides.viewId eq id) and (sides.relationshipId eq relationship) }.singleOrNull()?.let(::lineLayout)
        val source = if (sourceSide is SideChange.To) sourceSide.side to sourceSide.at else stored?.sourceSide to stored?.sourceAt
        val target = if (targetSide is SideChange.To) targetSide.side to targetSide.at else stored?.targetSide to stored?.targetAt
        val layout = LineLayout(source.first, source.second, target.first, target.second, if (routing is RoutingChange.To) routing.routing else stored?.routing)
        val v = Validation()
        val checked = checked(v, layout, "")
        v.throwIfInvalid()
        sides.deleteWhere { (viewId eq id) and (relationshipId eq relationship) }
        storeLines(id, mapOf(relationship to checked))
        detail(workspace, row, model)
    }

    /**
     * Makes the view look as [layout] says: exactly its cards, each where it says, and its lines attached and
     * routed as it says, every other line automatic. A card the layout leaves out goes as if taken off by hand;
     * one it adds must fit the view, as in [place]. A line of a relationship the model no longer has is skipped.
     * Nothing is stored unless every entry is fine. This is what an import and an undo are.
     */
    fun restore(workspace: String, id: String, layout: Layout): ViewDetail = db.tx {
        val workspaceId = workspaces.lockForWrite(workspace)
        val row = findRow(workspaceId, id) ?: throw notFound(id)
        val view = toView(row, workspace)
        val model = snapshot(workspace)
        val on = onView(entries(id))

        val v = Validation()
        val at = linkedMapOf<String, Point>()
        layout.elements.forEachIndexed { i, placement ->
            v.check(placement.element !in at, "elements[$i].element", "is on the layout twice")
            v.check(placement.x != null && placement.y != null, "elements[$i]", "needs x and y")
            at[placement.element] = Point(placement.x ?: 0, placement.y ?: 0)
        }
        val kept = on.keys.filterTo(linkedSetOf()) { it in at }
        val added = linkedSetOf<String>()
        layout.elements.forEachIndexed { i, placement ->
            if (placement.element in on || placement.element in added) return@forEachIndexed
            val refusal = ViewRules.refusal(view.kind, view.scope, kept + added, placement.element, model)
            if (refusal == null) added += placement.element else v.check(false, "elements[$i].element", refusal)
        }
        if (view.kind == ViewKind.SYSTEM_CONTEXT) {
            v.check(view.scope in at, "elements", "must include the scope of a system context, which is always on it")
        }
        val known = model.links.mapTo(hashSetOf()) { it.id }
        val lines = linkedMapOf<String, LineLayout>()
        layout.lines.forEachIndexed { i, line ->
            val checked = checked(v, line.layout, "lines[$i].")
            if (line.relationship in known) lines[line.relationship] = checked
        }
        v.throwIfInvalid()

        move(id, at.filterKeys { it in kept })
        store(id, on.keys - kept, Origin.REMOVED)
        store(id, added, Origin.HAND, at)
        sides.deleteWhere { viewId eq id }
        storeLines(id, lines)
        detail(workspace, row, model)
    }

    /** [layout] with each point checked into [v] and a side without a percentage at its middle. */
    private fun checked(v: Validation, layout: LineLayout, prefix: String): LineLayout {
        fun at(side: Side?, at: Int?, field: String): Int? {
            if (side == null) {
                v.check(at == null, "$prefix$field", "needs its side")
                return null
            }
            v.check(at == null || at in side.points(), "$prefix$field", "must be one of ${side.points().joinToString(", ")} on the ${side.wire} side")
            return at ?: 50
        }
        return layout.copy(sourceAt = at(layout.sourceSide, layout.sourceAt, "sourceAt"), targetAt = at(layout.targetSide, layout.targetAt, "targetAt"))
    }

    /** Stores [lines] for view [id], leaving out the automatic ones; rows they had must be gone. */
    private fun storeLines(id: String, lines: Map<String, LineLayout>) {
        sides.batchInsert(lines.filterValues { !it.automatic }.entries.sortedBy { it.key }) { (relationship, layout) ->
            this[sides.viewId] = id
            this[sides.relationshipId] = relationship
            this[sides.sourceSide] = layout.sourceSide?.wire
            this[sides.sourceAt] = layout.sourceAt
            this[sides.targetSide] = layout.targetSide?.wire
            this[sides.targetAt] = layout.targetAt
            this[sides.routing] = layout.routing?.wire
        }
    }

    private fun lineLayout(stored: ResultRow): LineLayout {
        val source = stored[sides.sourceSide]?.let { Side.parse(it) }
        val target = stored[sides.targetSide]?.let { Side.parse(it) }
        return LineLayout(
            source, source?.let { stored[sides.sourceAt] ?: 50 },
            target, target?.let { stored[sides.targetAt] ?: 50 },
            stored[sides.routing]?.let { Routing.parse(it) },
        )
    }

    private fun findRow(workspaceId: String, id: String): ResultRow? =
        t.selectAll().where { (t.id eq id) and (t.workspaceId eq workspaceId) }.singleOrNull()

    /** The model as the view rules see it. */
    private fun snapshot(workspace: String) = ModelSnapshot(
        elements.all(workspace).map { Node(it.id, it.kind, it.parent, it.name) },
        relationships.all(workspace).map { Link(it.id, it.source, it.target) },
    )

    /**
     * The view in full: its stored fields and cards with the lines and the notice the model gives them today.
     * Every call that returns a view builds it here, so that they all answer alike.
     */
    private fun detail(workspace: String, row: ResultRow, model: ModelSnapshot): ViewDetail {
        val id = row[t.id]
        val entries = entries(id)
        val placed = onView(entries).map { (element, at) -> ViewElement(element, at.x, at.y) }
            .sortedWith(compareBy({ it.y }, { it.x }, { it.element }))
        val storedSides = sides.selectAll().where { sides.viewId eq id }.associate { it[sides.relationshipId] to lineLayout(it) }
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
            pending = pending(view.kind, view.scope, entries, model),
        )
    }

    /** Where each of [cardIds] goes. */
    private fun layout(cardIds: Set<String>, model: ModelSnapshot): Map<String, Point> {
        val ordered = cardIds.sorted().map { card(it, cardIds, model) }
        val lines = ViewRules.lines(cardIds, model).map { it.source to it.target }
        return arranger.arrange(ordered, lines)
    }

    /** [element] as a card among [cardIds]: framed by its ancestors that are not cards themselves. */
    private fun card(element: String, cardIds: Set<String>, model: ModelSnapshot) =
        Card(element, model.ancestors(element).filter { it !in cardIds }.reversed())

    /** Where [new] go around the cards in [placed], which do not move. */
    private fun placeAmong(new: Collection<String>, placed: Map<String, Point>, model: ModelSnapshot): Map<String, Point> {
        val all = placed.keys + new
        return arranger.place(
            new.sorted().map { card(it, all, model) },
            placed.entries.sortedBy { it.key }.map { (element, at) -> Placed(card(element, all, model), at) },
        )
    }

    /** Stores [at] as the positions of cards already on view [id]. */
    private fun move(id: String, at: Map<String, Point>) {
        for ((element, point) in at) {
            cards.update({ (cards.viewId eq id) and (cards.elementId eq element) }) {
                it[x] = point.x
                it[y] = point.y
            }
        }
    }

    /** Stores [elements] on view [id] with [origin], at [at] or without a position; rows they had are replaced. */
    private fun store(id: String, elements: Collection<String>, origin: Origin, at: Map<String, Point?> = emptyMap()) {
        if (elements.isEmpty()) return
        cards.deleteWhere { (viewId eq id) and (elementId inList elements) }
        cards.batchInsert(elements.sorted()) { element ->
            this[cards.viewId] = id
            this[cards.elementId] = element
            this[cards.x] = at[element]?.x
            this[cards.y] = at[element]?.y
            this[cards.origin] = origin.wire
        }
    }

    /** Takes [elements] off view [id] without remembering them. */
    private fun forget(id: String, elements: Collection<String>) {
        if (elements.isNotEmpty()) cards.deleteWhere { (viewId eq id) and (elementId inList elements) }
    }

    /** Every row of view [id]: its cards and what was taken off it by hand. */
    private fun entries(id: String): List<Entry> = cards.selectAll().where { cards.viewId eq id }
        .map { Entry(it[cards.elementId], it[cards.x], it[cards.y], Origin.entries.first { o -> o.wire == it[cards.origin] }) }

    /** The cards among [entries], by element, at their positions. */
    private fun onView(entries: List<Entry>): Map<String, Point> =
        entries.filter { it.origin != Origin.REMOVED }.associate { it.element to Point(it.x ?: 0, it.y ?: 0) }

    /**
     * What the notice reports for a view of [kind] and [scope] that holds [entries]. Each list is ordered by
     * the element's name, then id.
     */
    private fun pending(kind: ViewKind, scope: String?, entries: List<Entry>, model: ModelSnapshot): Pending {
        val on = onView(entries).keys
        val removed = entries.filter { it.origin == Origin.REMOVED }.mapTo(hashSetOf()) { it.element }
        val conflicts = ViewRules.conflicts(kind, scope, on, model)
        val fits = ViewRules.fits(kind, scope, model)
        // Nothing is offered while one of its ancestors, or something inside it, is a card.
        val add = fits.filter { element ->
            element !in on && element !in removed &&
                model.ancestors(element).none { it in on } && on.none { element in model.ancestors(it) }
        }
        val remove = entries.filter { it.origin == Origin.RULE && it.element !in fits && it.element !in conflicts }.map { it.element }
        fun byName(ids: Collection<String>) = ids.sortedWith(compareBy({ nameKey(model.node(it)?.name ?: "") }, { it }))
        return Pending(byName(add), byName(remove), byName(conflicts))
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

/** One row of a view's contents: a card, or an element taken off by hand, which has no position. */
private data class Entry(val element: String, val x: Int?, val y: Int?, val origin: Origin)
