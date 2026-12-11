package com.askruedi.model.mcp

import com.askruedi.core.workspace.Workspace
import com.askruedi.model.domain.DEFAULT_INSTANCES
import com.askruedi.model.domain.Element
import com.askruedi.model.domain.Group
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.Model
import com.askruedi.model.domain.expectsTechnology
import com.askruedi.model.domain.isInstance
import com.askruedi.model.domain.parentKindsOf

/**
 * A whole model as text, one line per thing: top-level elements by kind, what is inside each
 * indented below it, groups with their members below them, the deployment by environment, then
 * the relationships. Every line carries the id and version an edit needs.
 */
internal fun outlineOf(workspace: Workspace, model: Model): String = buildString {
    val byId = model.elements.associateBy { it.id }
    val inside = model.elements.filter { it.parent != null }.groupBy { it.parent!! }
    val groupsOf = model.groups.groupBy { it.parent }
    val environments = model.deploymentEnvironments.associateBy { it.id }

    /** The names from the top down to the element; a deployment element starts at its environment. */
    fun path(id: String): String {
        val chain = generateSequence(byId[id]) { it.parent?.let(byId::get) }.toList().reversed()
        val environment = chain.firstOrNull()?.environment?.let(environments::get)?.name
        return (listOfNotNull(environment) + chain.map { it.name }).joinToString(" / ")
    }

    fun indent(depth: Int) = append("\n").append("  ".repeat(depth)).append("- ")

    lateinit var listed: (List<Element>, List<Group>, Int, Boolean) -> Unit

    /** A line says the element's kind, except a top-level person or software system: that one has it from its heading. */
    fun line(e: Element, depth: Int) {
        indent(depth)
        if (e.parent != null || e.environment != null) append(e.kind.wire).append(' ')
        if (e.kind.isInstance()) {
            append("of ${e.instanceOf?.let(::path)} id=${e.id} version=${e.version}")
            return
        }
        append(e.name)
        e.external?.let { append(if (it) " [external]" else " [internal]") }
        e.containerType?.let { append(" (${it.wire})") }
        (e.technology ?: "NO TECHNOLOGY".takeIf { e.kind.expectsTechnology() })?.let { append(" [$it]") }
        e.instances?.takeIf { it != DEFAULT_INSTANCES }?.let { append(" x $it") }
        append(" id=${e.id} version=${e.version} | ${e.description ?: "NO DESCRIPTION"}")
        listed(inside[e.id].orEmpty(), groupsOf[e.id].orEmpty(), depth + 1, true)
    }

    val inUse = model.elements.mapNotNull { it.group }.toSet()

    // Elements that share a parent: each group with its members below it, then the ungrouped ones.
    // A group without members anywhere is listed where [emptyGroups] says, so that it shows once.
    listed = { elements, groups, depth, emptyGroups ->
        for (group in groups) {
            val members = elements.filter { it.group == group.id }
            if (members.isEmpty() && (!emptyGroups || group.id in inUse)) continue
            indent(depth).append("group ${group.name} id=${group.id} version=${group.version}")
            group.colour?.let { append(" colour=${it.wire}") }
            members.forEach { line(it, depth + 1) }
        }
        elements.filter { it.group == null }.forEach { line(it, depth) }
    }

    append("Workspace ${workspace.key} \"${workspace.name}\" (version ${workspace.version})")
    workspace.description?.let { append("\n$it") }
    for (kind in Kind.entries.filter { parentKindsOf(it).isEmpty() }) {
        val group = model.elements.filter { it.kind == kind }
        append("\n\n${kind.wire} (${group.size})")
        // A group of the workspace can hold both people and software systems; one without members is listed once.
        listed(group, groupsOf[null].orEmpty(), 0, kind == Kind.SOFTWARE_SYSTEM)
    }
    for (environment in model.deploymentEnvironments) {
        append("\n\ndeployment_environment ${environment.name} id=${environment.id} version=${environment.version}")
        append(" | ${environment.description ?: "NO DESCRIPTION"}")
        model.elements.filter { it.environment == environment.id && it.parent == null }.forEach { line(it, 0) }
    }
    append("\n\nrelationship (${model.relationships.size})")
    for (r in model.relationships) {
        append("\n- ${path(r.source)} -> ${path(r.target)} | ${r.description ?: "NO DESCRIPTION"}")
        r.technology?.let { append(" [$it]") }
        append(" id=${r.id} version=${r.version}")
    }
}
