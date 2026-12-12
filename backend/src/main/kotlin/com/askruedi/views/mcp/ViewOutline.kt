package com.askruedi.views.mcp

import com.askruedi.model.domain.Element
import com.askruedi.model.domain.Relationship
import com.askruedi.views.domain.Side
import com.askruedi.views.domain.ViewDetail

/**
 * A view as text, one line per thing: the view itself, its cards, its lines and what is pending. A section
 * with nothing in it is left out. A line whose points are stored ends in `[sides bottom@50→top@25]`, side and percent along it,
 * `auto` for an end that is not; one with a routing of its own adds `[routing straight]`. [elements] and [relationships] are those of the view's workspace; they
 * give the names and descriptions the view itself does not carry.
 */
internal fun viewOutline(view: ViewDetail, elements: List<Element>, relationships: List<Relationship>): String {
    val byId = elements.associateBy { it.id }
    val described = relationships.associateBy { it.id }

    fun name(id: String) = byId[id]?.name ?: id
    fun thing(id: String) = "$id ${byId[id]?.kind?.wire ?: "element"} \"${name(id)}\""

    val out = mutableListOf<String>()
    val scope = view.scope?.let { " scope=$it \"${name(it)}\"" } ?: ""
    out += "view ${view.id} v${view.version} ${view.kind.wire} \"${view.name}\"$scope"

    if (view.elements.isNotEmpty()) {
        out += "cards (each ${view.cardWidth}x${view.cardHeight}, x,y is the top-left corner):"
        view.elements.forEach { out += "- ${thing(it.element)} at ${it.x},${it.y}" }
    }

    if (view.lines.isNotEmpty()) {
        out += "lines:"
        for (line in view.lines) {
            val label = when (line.relationships.size) {
                1 -> described[line.relationships.single()]?.description?.let { " · $it" } ?: ""
                else -> " · ${line.relationships.size} relationships"
            }
            val origin = if (line.derived) "derived from ${line.relationships.joinToString(", ")}" else "relationship ${line.relationships.single()}"
            fun point(side: Side?, at: Int?) = side?.let { "${it.wire}@${at ?: 50}" } ?: "auto"
            val sides = if (line.sourceSide == null && line.targetSide == null) "" else
                " [sides ${point(line.sourceSide, line.sourceAt)}→${point(line.targetSide, line.targetAt)}]"
            val routing = line.routing?.let { " [routing ${it.wire}]" } ?: ""
            out += "- ${line.source} \"${name(line.source)}\" -> ${line.target} \"${name(line.target)}\"$label [$origin]$sides$routing"
        }
    }

    val pending = view.pending
    if (pending.add.isNotEmpty() || pending.remove.isNotEmpty() || pending.conflicts.isNotEmpty()) {
        out += "pending:"
        pending.add.forEach { out += "- add: ${thing(it)}" }
        pending.remove.forEach { out += "- remove: ${thing(it)} no longer fits" }
        val cards = view.elements.mapTo(hashSetOf()) { it.element }
        fun above(id: String?) = generateSequence(id?.let { byId[it]?.parent }) { byId[it]?.parent }
        val aboveScope = above(view.scope).toSet()
        for (id in pending.conflicts) {
            val beside = above(id).firstOrNull { it in cards }
            out += when {
                id in aboveScope || beside == null -> "- conflict: ${thing(id)} now contains what this view is about"
                else -> "- conflict: ${thing(id)} is now part of \"${name(beside)}\", which is on this view"
            }
        }
    }
    return out.joinToString("\n")
}
