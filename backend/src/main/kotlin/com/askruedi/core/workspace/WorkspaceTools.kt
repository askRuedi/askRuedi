package com.askruedi.core.workspace

import com.askruedi.core.mcp.GuideSection
import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.PageRequest
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse
import jakarta.inject.Singleton
import kotlinx.serialization.builtins.ListSerializer

private const val COLOUR =
    "The base colour of the workspace's model elements: one of ${BaseColour.NAMES}. Green unless given. A group can have its own; external elements stay grey."

internal class WorkspaceTools(private val service: WorkspaceService) {

    @Tool(name = "workspace_list", description = "Lists all workspaces with their key, name and version.", annotations = Tool.Annotations(readOnlyHint = true))
    fun list(): ToolResponse = tool {
        val all = service.list(PageRequest(1, PageRequest.MAX_SIZE, "name", false)).items
        McpJson.encodeToString(ListSerializer(Workspace.serializer()), all)
    }

    @Tool(name = "workspace_create", description = "Creates a workspace. The key is permanent; if omitted it is derived from the name.")
    fun create(
        @ToolArg(description = "Display name") name: String,
        @ToolArg(description = "Permanent short handle: 2-64 lowercase letters, digits or hyphens", required = false) key: String?,
        @ToolArg(description = "What this workspace describes", required = false) description: String?,
        @ToolArg(description = COLOUR, required = false) colour: String?,
    ): ToolResponse = tool { json(service.create(NewWorkspace(name, key, description, colour))) }

    @Tool(name = "workspace_update", description = "Changes a workspace's name, description or colour. Only the fields given change; an empty description clears it. The key cannot change.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(required = false) name: String?,
        @ToolArg(required = false) description: String?,
        @ToolArg(description = COLOUR, required = false) colour: String?,
    ): ToolResponse = tool { json(service.update(workspace, WorkspaceChange(version, name, description, colour))) }

    @Tool(
        name = "workspace_delete",
        description = "Deletes a workspace and its whole model. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(@ToolArg(description = "Workspace key") workspace: String): ToolResponse = tool {
        service.delete(workspace)
        """{"deleted":"$workspace"}"""
    }

    private fun json(w: Workspace) = McpJson.encodeToString(Workspace.serializer(), w)
}

@Singleton
internal class WorkspaceGuide : GuideSection {
    override val order = 10
    override val title = "Workspaces"
    override fun text() = """
        A workspace is the topmost object: it holds one model and describes one organisation, department or product area.
        Everything else belongs to exactly one workspace. A workspace has a permanent `key` (used in every other tool) and a name.
        Start with `workspace_list`. Every record carries a `version`; pass the version you last read to any update.
        If an update fails with `stale_version`, the error contains the current record: apply your change to it and retry.
        Errors carry a stable `code`: validation_failed, not_found, name_taken, key_taken, stale_version.
    """.trimIndent()
}
