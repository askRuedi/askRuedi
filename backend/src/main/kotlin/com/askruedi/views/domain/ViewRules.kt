package com.askruedi.views.domain

import com.askruedi.model.domain.Hierarchy
import com.askruedi.model.domain.Kind

/** An element as the view rules see it: what it is, what it sits inside, and the name refusals call it by. */
internal data class Node(val id: String, val kind: Kind, val parent: String?, val name: String)

/** A relationship as the view rules see it. */
internal data class Link(val id: String, val source: String, val target: String)

/** The elements and relationships of one workspace, which is all the view rules need to know. */
internal class ModelSnapshot(nodes: Collection<Node>, val links: List<Link>) {
    private val byId: Map<String, Node> = nodes.associateBy { it.id }
    private val hierarchy = Hierarchy(byId.mapValues { it.value.parent })

    fun node(id: String): Node? = byId[id]

    val nodes: Collection<Node> get() = byId.values

    /** The parent, its parent and so on, nearest first. */
    fun ancestors(id: String): List<String> = hierarchy.ancestors(id)
}

/** What fits a view, which lines it shows and what may not be put on it. Pure: no database. */
internal object ViewRules {

    /** The elements the rule of [kind] puts on a view of [scope]: what smart add adds. */
    fun fits(kind: ViewKind, scope: String?, model: ModelSnapshot): Set<String> {
        if (kind == ViewKind.SYSTEM_LANDSCAPE) {
            return model.nodes.filter { it.kind in kind.shows }.mapTo(linkedSetOf()) { it.id }
        }
        val scopeNode = model.node(scope ?: return emptySet())?.takeIf { it.kind == kind.scopeKind } ?: return emptySet()
        val primaryKind = when (kind) {
            ViewKind.SYSTEM_CONTEXT -> null
            ViewKind.CONTAINER -> Kind.CONTAINER
            else -> Kind.COMPONENT
        }
        val primary: Set<String> =
            if (primaryKind == null) setOf(scopeNode.id)
            else model.nodes.filter { it.kind == primaryKind && it.parent == scopeNode.id }.mapTo(linkedSetOf()) { it.id }
        val system = if (kind == ViewKind.COMPONENT) model.ancestors(scopeNode.id).firstOrNull { model.node(it)?.kind == Kind.SOFTWARE_SYSTEM } else null
        val frame = setOf(scopeNode.id) + model.ancestors(scopeNode.id)

        fun inside(id: String) = id in primary || model.ancestors(id).any { it in primary }
        fun nearest(id: String, kinds: Set<Kind>) = (listOf(id) + model.ancestors(id)).firstOrNull { model.node(it)?.kind in kinds }
        fun shownAs(id: String): String? =
            if (system != null && system in model.ancestors(id)) nearest(id, setOf(Kind.CONTAINER)) else nearest(id, setOf(Kind.PERSON, Kind.SOFTWARE_SYSTEM))

        val fits = linkedSetOf<String>()
        if (kind == ViewKind.SYSTEM_CONTEXT) fits += scopeNode.id else fits += primary
        for (link in model.links) {
            val sourceInside = inside(link.source)
            val targetInside = inside(link.target)
            if (sourceInside == targetInside) continue
            val shown = shownAs(if (sourceInside) link.target else link.source) ?: continue
            // The scope is the frame, and so is whatever it sits in: neither is ever a card.
            if (kind != ViewKind.SYSTEM_CONTEXT && shown in frame) continue
            fits += shown
        }
        return fits
    }

    /**
     * The lines of a view that shows [cards]: each end of a relationship is represented by the nearest of
     * itself and its ancestors that is a card. [sides] are the stored points and routing by relationship id;
     * they are applied to the line that stands for exactly that one relationship. Sorted by line id.
     */
    fun lines(cards: Set<String>, model: ModelSnapshot, sides: Map<String, LineLayout> = emptyMap()): List<ViewLine> {
        fun representative(id: String) = if (id in cards) id else model.ancestors(id).firstOrNull { it in cards }

        val direct = mutableListOf<Link>()
        val derived = linkedMapOf<Pair<String, String>, MutableList<String>>()
        for (link in model.links) {
            val source = representative(link.source) ?: continue
            val target = representative(link.target) ?: continue
            if (source == target) continue
            if (source == link.source && target == link.target) direct += link
            else derived.getOrPut(source to target) { mutableListOf() } += link.id
        }
        val shownDirect = direct.map { it.source to it.target }.toSet()

        fun line(id: String, source: String, target: String, relationships: List<String>, isDerived: Boolean): ViewLine {
            val stored = relationships.singleOrNull()?.let { sides[it] }
            return ViewLine(id, source, target, relationships, isDerived, stored?.sourceSide, stored?.targetSide, stored?.sourceAt, stored?.targetAt, stored?.routing)
        }

        val lines = direct.map { line(it.id, it.source, it.target, listOf(it.id), false) } +
            derived.filterKeys { it !in shownDirect }.map { (ends, ids) ->
                line("derived:${ends.first}:${ends.second}", ends.first, ends.second, ids.sorted(), true)
            }
        return lines.sortedBy { it.id }
    }

    /** Why [element] may not be put on the view, or null when it may. */
    fun refusal(kind: ViewKind, scope: String?, cards: Set<String>, element: String, model: ModelSnapshot): String? {
        val node = model.node(element) ?: return "Element $element does not exist in this workspace."
        fun name(id: String) = model.node(id)?.name ?: id
        if (node.kind !in kind.shows) return "A ${kind.label} cannot show a ${node.kind.label}."
        if (kind.scopeKind != null && scope != null) {
            if (element == scope && kind != ViewKind.SYSTEM_CONTEXT) return "${node.name} is the scope of this ${kind.label}, which is drawn as its frame."
            if (element in model.ancestors(scope)) return "${node.name} contains the scope of this ${kind.label}, which is drawn as its frame."
        }
        model.ancestors(element).firstOrNull { it in cards }?.let { return "${node.name} is part of ${name(it)}, which is already on this view." }
        cards.firstOrNull { element in model.ancestors(it) }?.let { return "${name(it)} is part of ${node.name} and is already on this view." }
        return null
    }

    /**
     * Cards that sit beside one of their own ancestors, and cards that are an ancestor of the scope. A card
     * whose only ancestor on the view is itself in the second group is not counted: taking that one off clears it.
     */
    fun conflicts(kind: ViewKind, scope: String?, cards: Set<String>, model: ModelSnapshot): Set<String> {
        val aboveScope = if (kind.scopeKind != null && scope != null) model.ancestors(scope).toSet() else emptySet()
        val aboveScopeCards = cards.filterTo(linkedSetOf()) { it in aboveScope }
        val rest = cards - aboveScopeCards
        return aboveScopeCards + rest.filter { card -> model.ancestors(card).any { it in rest } }
    }
}
