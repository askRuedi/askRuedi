package com.askruedi.model.mcp

import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.domain.Deletion
import com.askruedi.model.domain.Element
import com.askruedi.model.domain.ElementChange
import com.askruedi.model.domain.ElementFilter
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.HealthReport
import com.askruedi.model.domain.HealthService
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.ModelService
import com.askruedi.model.domain.NewElement
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse

private const val KINDS =
    "person, software_system, container, component, deployment_node, infrastructure_node, software_system_instance or container_instance"
private const val CONTAINER_TYPES =
    "Containers only: what it is, one of web_app, mobile_app, desktop_app, command_line_app, api, service, worker, " +
        "serverless_function, ai_agent, ai_function, database, message_broker, object_store, cache. Leave it out when none fits."
private const val EXTERNAL = "true if it is outside the organisation the workspace describes (a customer, a partner, a third-party or cloud service), false if inside"
private const val INSTANCES = "Deployment nodes only: how many there are, a number or a range such as 4, 1..3 or 1..N. Defaults to 1."
private const val GROUP = "Id of a group with the same parent as the element (a group of the workspace for a person or software system)"
private const val TECHNOLOGIES =
    "Ids of technologies of the workspace's catalogue, in order (technology_list finds them, technology_create adds one). The first ones show on diagrams."
private const val TECHNOLOGY =
    "Instead of `technologies`: their names with commas between, for example 'Kotlin, Quarkus' or 'PostgreSQL 16'. A name the catalogue does not have is added to it."
private const val PARENT =
    "Id of the element it sits inside: a software system for a container, a container for a component, a deployment node for an infrastructure node, an instance or a nested deployment node"

internal class ModelTools(
    private val service: ElementService,
    private val models: ModelService,
    private val workspaces: WorkspaceService,
    private val health: HealthService,
) {

    @Tool(
        name = "model_outline",
        description = "The whole model of a workspace in compact form: every element with what is inside it, groups with their members, the deployment by environment, then every relationship, each with id and version. Use it to orient yourself before changing anything.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun outline(@ToolArg(description = "Workspace key") workspace: String): ToolResponse = tool {
        outlineOf(workspaces.get(workspace), models.read(workspace))
    }

    @Tool(
        name = "model_health",
        description = "Checks a workspace and lists what it finds, as warnings and suggestions (advice: missing descriptions and technologies, elements a view could show and does not, elements without relationships, deprecated or retired technologies still assigned, a technology whose name another lists as an alias). Each finding names its rule and the id of the element, relationship, technology or view it is about, and for a technology in `owners` the elements and relationships that have it; `rules` explains every rule and how to resolve it. It changes nothing. Call it again after changes to see what is left.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun health(@ToolArg(description = "Workspace key") workspace: String): ToolResponse = tool {
        McpJson.encodeToString(HealthReport.serializer(), health.check(workspace))
    }

    @Tool(
        name = "element_list",
        description = "Elements of a workspace, a page at a time, narrowed by kind, parent or name. For models too large to read whole with model_outline.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun list(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = KINDS, required = false) kind: String?,
        @ToolArg(description = "Only what sits directly inside this element", required = false) parent: String?,
        @ToolArg(description = "Only the members of this group", required = false) group: String?,
        @ToolArg(description = "Only the deployment elements of this deployment environment", required = false) environment: String?,
        @ToolArg(description = "Only names containing this text", required = false) q: String?,
        @ToolArg(description = "Starts at 1", required = false) page: Int?,
        @ToolArg(description = "Up to ${PageRequest.MAX_SIZE}; default ${PageRequest.DEFAULT_SIZE}", required = false) size: Int?,
    ): ToolResponse = tool {
        val found = service.list(
            workspace,
            ElementFilter(kind = kind?.let(::kind), q = q, parent = parent, group = group, environment = environment),
            PageRequest.of(page, size, null, ElementService.SORTABLE, "name,asc"),
        )
        McpJson.encodeToString(Page.serializer(Element.serializer()), found)
    }

    @Tool(name = "element_get", description = "One element in full.", annotations = Tool.Annotations(readOnlyHint = true))
    fun get(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Element id") id: String,
    ): ToolResponse = tool { json(service.get(workspace, id)) }

    @Tool(name = "element_create", description = "Adds an element to a workspace's model: a person, software system, container or component, or part of a deployment. Always give a short description of what it does or who it is, and a technology for a container or component.")
    fun create(
        @ToolArg(description = KINDS) kind: String,
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Unique among the elements of its kind with the same parent, compared without regard to case. Required, except for an instance, which has none of its own.", required = false) name: String?,
        @ToolArg(description = "One or two sentences: responsibilities at a glance", required = false) description: String?,
        @ToolArg(description = "People and software systems only. $EXTERNAL. Defaults to false.", required = false) external: Boolean?,
        @ToolArg(description = TECHNOLOGIES, required = false) technologies: List<String>?,
        @ToolArg(description = TECHNOLOGY, required = false) technology: String?,
        @ToolArg(description = CONTAINER_TYPES, required = false) containerType: String?,
        @ToolArg(description = "$PARENT. Required for all of these but a deployment node.", required = false) parent: String?,
        @ToolArg(description = GROUP, required = false) group: String?,
        @ToolArg(description = "Id of the deployment environment. Required for a deployment node without a parent; everything else in a deployment takes it from its parent.", required = false) environment: String?,
        @ToolArg(description = INSTANCES, required = false) instances: String?,
        @ToolArg(description = "Instances only, and required there: id of the software system or container this is an instance of", required = false) instanceOf: String?,
    ): ToolResponse = tool {
        val new = NewElement(
            kind(kind), name, description, external, technology, parent, group, environment, instances, instanceOf,
            containerType, technologies,
        )
        json(service.create(workspace, new))
    }

    @Tool(name = "element_update", description = "Changes an element. Only the fields given change; an empty description, technology or group clears it. Giving another parent moves it and takes it out of its group. The kind cannot change.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Element id") id: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(required = false) name: String?,
        @ToolArg(required = false) description: String?,
        @ToolArg(description = "People and software systems only. $EXTERNAL.", required = false) external: Boolean?,
        @ToolArg(description = "$TECHNOLOGIES The whole list in its new order; an empty list clears it.", required = false) technologies: List<String>?,
        @ToolArg(description = "$TECHNOLOGY Empty clears it.", required = false) technology: String?,
        @ToolArg(description = "$CONTAINER_TYPES Empty clears it.", required = false) containerType: String?,
        @ToolArg(description = "$PARENT. Empty moves a deployment node to the top of its environment.", required = false) parent: String?,
        @ToolArg(description = "$GROUP. Empty takes it out of its group.", required = false) group: String?,
        @ToolArg(description = INSTANCES, required = false) instances: String?,
    ): ToolResponse = tool {
        val change = ElementChange(
            version, name, description, external, technology, parent, group, instances,
            containerType = containerType, technologies = technologies,
        )
        json(service.update(workspace, id, change))
    }

    @Tool(
        name = "element_delete",
        description = "Removes an element from the model, with everything inside it, its groups, the instances of it on deployment nodes and every relationship that touches any of that. The answer says what went with it. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Element id") id: String,
    ): ToolResponse = tool { McpJson.encodeToString(Deletion.serializer(), service.delete(workspace, id)) }

    private fun kind(value: String): Kind = Kind.parse(value) ?: throw RuediException.invalid("kind", "must be $KINDS")


    private fun json(e: Element) = McpJson.encodeToString(Element.serializer(), e)
}
