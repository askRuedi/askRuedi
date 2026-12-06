package com.askruedi.model.mcp

import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.model.domain.Deletion
import com.askruedi.model.domain.DeploymentEnvironment
import com.askruedi.model.domain.EnvironmentChange
import com.askruedi.model.domain.EnvironmentService
import com.askruedi.model.domain.NewEnvironment
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse

internal class EnvironmentTools(private val service: EnvironmentService) {

    @Tool(name = "environment_create", description = "Adds a deployment environment, such as Production or Staging. Deployment nodes are then created in it with element_create.")
    fun create(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Unique in the workspace, compared without regard to case") name: String,
        @ToolArg(description = "What it is for and where it runs", required = false) description: String?,
    ): ToolResponse = tool { json(service.create(workspace, NewEnvironment(name, description))) }

    @Tool(name = "environment_update", description = "Changes a deployment environment. Only the fields given change; an empty description clears it.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Environment id") id: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(required = false) name: String?,
        @ToolArg(required = false) description: String?,
    ): ToolResponse = tool { json(service.update(workspace, id, EnvironmentChange(version, name, description))) }

    @Tool(
        name = "environment_delete",
        description = "Removes a deployment environment with every deployment node, infrastructure node and instance in it. The software systems and containers stay. The answer says what went with it. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Environment id") id: String,
    ): ToolResponse = tool { McpJson.encodeToString(Deletion.serializer(), service.delete(workspace, id)) }

    private fun json(e: DeploymentEnvironment) = McpJson.encodeToString(DeploymentEnvironment.serializer(), e)
}
