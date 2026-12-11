package com.askruedi.model.mcp

import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.model.domain.NewRelationship
import com.askruedi.model.domain.Relationship
import com.askruedi.model.domain.RelationshipChange
import com.askruedi.model.domain.RelationshipFilter
import com.askruedi.model.domain.RelationshipService
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse

private const val DESCRIPTION = "What the source does with the target, read in the direction of the arrow: 'Places orders using'. Avoid a bare 'Uses'."
private const val TECHNOLOGIES = "How they talk: ids of technologies of the workspace's catalogue, in order. Expected between containers."
private const val TECHNOLOGY = "Instead of `technologies`: their names with commas between, for example 'JSON/HTTPS' or 'gRPC, HTTP/2'. A name the catalogue does not have is added to it."

internal class RelationshipTools(private val service: RelationshipService) {

    @Tool(
        name = "relationship_list",
        description = "Relationships of a workspace, a page at a time, optionally only those that start or end at one element. model_outline shows all of them at once.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun list(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Only relationships that start or end at this element", required = false) element: String?,
        @ToolArg(description = "Starts at 1", required = false) page: Int?,
        @ToolArg(description = "Up to ${PageRequest.MAX_SIZE}; default ${PageRequest.DEFAULT_SIZE}", required = false) size: Int?,
    ): ToolResponse = tool {
        val found = service.list(
            workspace, RelationshipFilter(element = element),
            PageRequest.of(page, size, null, RelationshipService.SORTABLE, "description,asc"),
        )
        McpJson.encodeToString(Page.serializer(Relationship.serializer()), found)
    }

    @Tool(name = "relationship_create", description = "Adds a relationship from one element to another. It has one direction; for traffic both ways create two. Always describe it.")
    fun create(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Id of the element it starts at") source: String,
        @ToolArg(description = "Id of the element it points at") target: String,
        @ToolArg(description = DESCRIPTION, required = false) description: String?,
        @ToolArg(description = TECHNOLOGIES, required = false) technologies: List<String>?,
        @ToolArg(description = TECHNOLOGY, required = false) technology: String?,
    ): ToolResponse = tool { json(service.create(workspace, NewRelationship(source, target, description, technology, technologies))) }

    @Tool(name = "relationship_update", description = "Changes a relationship. Only the fields given change; an empty description or technology clears it.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Relationship id") id: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(description = "Id of the element it starts at", required = false) source: String?,
        @ToolArg(description = "Id of the element it points at", required = false) target: String?,
        @ToolArg(description = DESCRIPTION, required = false) description: String?,
        @ToolArg(description = "$TECHNOLOGIES The whole list in its new order; an empty list clears it.", required = false) technologies: List<String>?,
        @ToolArg(description = "$TECHNOLOGY Empty clears it.", required = false) technology: String?,
    ): ToolResponse = tool {
        json(service.update(workspace, id, RelationshipChange(version, source, target, description, technology, technologies)))
    }

    @Tool(
        name = "relationship_delete",
        description = "Removes a relationship. The elements stay. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Relationship id") id: String,
    ): ToolResponse = tool {
        service.delete(workspace, id)
        """{"deleted":"$id"}"""
    }

    private fun json(r: Relationship) = McpJson.encodeToString(Relationship.serializer(), r)
}
