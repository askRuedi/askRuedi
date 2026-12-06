package com.askruedi.model.mcp

import com.askruedi.core.mcp.GuideSection
import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.RuediException
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.domain.Element
import com.askruedi.model.domain.ElementChange
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.Location
import com.askruedi.model.domain.NewElement
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse
import jakarta.inject.Singleton

private const val KINDS = "person or software_system"
private const val LOCATIONS = "internal (inside the organisation the workspace describes) or external (outside it)"

internal class ModelTools(private val service: ElementService, private val workspaces: WorkspaceService) {

    @Tool(
        name = "model_outline",
        description = "The whole model of a workspace in compact form: every person and software system with id, version, location and description. Use it to orient yourself before changing anything.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun outline(@ToolArg(description = "Workspace key") workspace: String): ToolResponse = tool {
        val ws = workspaces.get(workspace)
        val elements = service.all(workspace)
        buildString {
            append("Workspace ${ws.key} \"${ws.name}\" (version ${ws.version})")
            ws.description?.let { append("\n$it") }
            for (kind in Kind.entries) {
                val group = elements.filter { it.kind == kind }
                append("\n\n${kind.wire} (${group.size})")
                for (e in group) {
                    append("\n- ${e.name} [${e.location.wire}] id=${e.id} version=${e.version}")
                    append(if (e.description == null) " | NO DESCRIPTION" else " | ${e.description}")
                }
            }
        }
    }

    @Tool(name = "element_get", description = "One person or software system in full.", annotations = Tool.Annotations(readOnlyHint = true))
    fun get(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Element id") id: String,
    ): ToolResponse = tool { json(service.get(workspace, id)) }

    @Tool(name = "element_create", description = "Adds a person or a software system to a workspace's model. Always give a short description of what it does or who it is.")
    fun create(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = KINDS) kind: String,
        @ToolArg(description = "Unique within the workspace and kind, compared without regard to case") name: String,
        @ToolArg(description = "One or two sentences: responsibilities at a glance", required = false) description: String?,
        @ToolArg(description = "$LOCATIONS. Defaults to internal.", required = false) location: String?,
    ): ToolResponse = tool {
        val k = Kind.parse(kind) ?: throw RuediException.invalid("kind", "must be $KINDS")
        json(service.create(workspace, NewElement(k, name, description, location(location) ?: Location.INTERNAL)))
    }

    @Tool(name = "element_update", description = "Changes a person or software system. Only the fields given change; an empty description clears it. The kind cannot change.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Element id") id: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(required = false) name: String?,
        @ToolArg(required = false) description: String?,
        @ToolArg(description = LOCATIONS, required = false) location: String?,
    ): ToolResponse = tool { json(service.update(workspace, id, ElementChange(version, name, description, location(location)))) }

    @Tool(
        name = "element_delete",
        description = "Removes a person or software system from the model. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Element id") id: String,
    ): ToolResponse = tool {
        service.delete(workspace, id)
        """{"deleted":"$id"}"""
    }

    private fun location(value: String?): Location? =
        value?.let { Location.parse(it) ?: throw RuediException.invalid("location", "must be internal or external") }

    private fun json(e: Element) = McpJson.encodeToString(Element.serializer(), e)
}

@Singleton
internal class ModelGuide : GuideSection {
    override val order = 20
    override val title = "The model (C4)"
    override fun text() = """
        A model holds the people and software systems of a workspace, following the C4 model (c4model.com).

        Kinds: ${Kind.entries.joinToString(", ") { it.wire }}. The list is closed.
        - person: a human user of the software: an actor, role, persona or named individual.
        - software_system: the highest level of abstraction; something that delivers value to its users, owned by one team.
          NOT software systems: product domains, bounded contexts, business capabilities, teams, tribes or squads.

        Location: ${Location.entries.joinToString(", ") { it.wire }}. It applies to people and software systems alike.
        - internal: inside the organisation the workspace describes (its staff, the systems it owns).
        - external: outside it (customers, partners, third-party and cloud services).

        Rules ruedi enforces, each as an error:
        1. kind is one of the kinds above and cannot change after creation.
        2. People and software systems are top-level; nothing can be given a parent.
        3. name is required, at most ${ElementService.MAX_NAME} characters, and unique within its workspace and kind. "CRM" and "crm" are the same name.
        4. location is internal or external.
        5. description is at most ${ElementService.MAX_DESCRIPTION} characters.

        Guidance, not enforced: C4 asks for a short description on every element. Always write one.
        Technology belongs to containers and components, which ruedi does not have yet; do not put it in names.

        Workflow: `model_outline` to see the model, then `element_create`, `element_update` (pass the version you read), `element_delete`.
    """.trimIndent()
}
