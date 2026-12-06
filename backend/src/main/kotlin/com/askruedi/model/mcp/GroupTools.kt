package com.askruedi.model.mcp

import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.model.domain.Group
import com.askruedi.model.domain.GroupChange
import com.askruedi.model.domain.GroupService
import com.askruedi.model.domain.NewGroup
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse

internal class GroupTools(private val service: GroupService) {

    @Tool(name = "group_create", description = "Adds a named group. Without a parent it holds people and software systems; with a software system as parent, that system's containers; with a container, its components. Put an element into it with the element's `group`.")
    fun create(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Unique among the groups with the same parent, compared without regard to case") name: String,
        @ToolArg(description = "Id of the software system or container whose children it groups. Leave out for people and software systems.", required = false) parent: String?,
    ): ToolResponse = tool { json(service.create(workspace, NewGroup(name, parent))) }

    @Tool(name = "group_update", description = "Renames a group. Its parent cannot change.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Group id") id: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg name: String,
    ): ToolResponse = tool { json(service.update(workspace, id, GroupChange(version, name))) }

    @Tool(
        name = "group_delete",
        description = "Removes a group. Its members stay in the model, ungrouped. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Group id") id: String,
    ): ToolResponse = tool {
        service.delete(workspace, id)
        """{"deleted":"$id"}"""
    }

    private fun json(g: Group) = McpJson.encodeToString(Group.serializer(), g)
}
