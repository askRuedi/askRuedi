package com.askruedi.model.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.domain.ContainerType
import com.askruedi.model.domain.Element
import com.askruedi.model.domain.ElementChange
import com.askruedi.model.domain.ElementFilter
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.NewElement
import com.askruedi.model.domain.canBeExternal
import com.askruedi.model.domain.isInstance
import com.askruedi.model.domain.needsParent
import jakarta.ws.rs.DELETE
import jakarta.ws.rs.GET
import jakarta.ws.rs.POST
import jakarta.ws.rs.PUT
import jakarta.ws.rs.Path
import jakarta.ws.rs.PathParam
import jakarta.ws.rs.QueryParam
import jakarta.ws.rs.core.Response
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Content
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter
import org.eclipse.microprofile.openapi.annotations.media.Schema
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse

/** What a new element may carry. Which fields apply depends on the kind; the service refuses the others. */
@Serializable
data class ElementCreate(
    val name: String? = null,
    val description: String? = null,
    val external: Boolean? = null,
    /** Ids of technologies of the workspace, in order. */
    val technologies: List<String>? = null,
    /** Their names with commas between: the older way to say it. A name the catalogue does not have is added to it. */
    val technology: String? = null,
    val containerType: ContainerType? = null,
    val parent: String? = null,
    val group: String? = null,
    val environment: String? = null,
    val instances: String? = null,
    val instanceOf: String? = null,
)

/** The shape `GET` returns, so a caller can read, change and send back. */
@Serializable
data class ElementUpdate(
    val name: String? = null,
    val description: String? = null,
    val external: Boolean? = null,
    /** Ids of technologies of the workspace, in order. */
    val technologies: List<String>? = null,
    /** Their names with commas between: the older way to say it. A name the catalogue does not have is added to it. */
    val technology: String? = null,
    val containerType: ContainerType? = null,
    val parent: String? = null,
    val group: String? = null,
    val environment: String? = null,
    val instances: String? = null,
    val instanceOf: String? = null,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val kind: Kind? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

internal fun externalParam(value: String?): Boolean? = value?.takeIf { it.isNotBlank() }?.let {
    it.toBooleanStrictOrNull() ?: throw RuediException.invalid("external", "must be true or false")
}

internal fun kindParam(value: String?): Kind? = value?.takeIf { it.isNotBlank() }?.let {
    Kind.parse(it) ?: throw RuediException.invalid("kind", "must be one of ${Kind.entries.joinToString(", ") { k -> k.wire }}")
}

internal fun idsParam(value: String?): List<String>? = value?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }

internal fun textParam(value: String?): String? = value?.takeIf { it.isNotBlank() }

/** Every kind of element is the same thing underneath; each gets its own typed resource. */
internal abstract class ElementResource(private val kind: Kind, private val service: ElementService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false) @QueryParam("external") external: String?,
        @Parameter(required = false) @QueryParam("parent") parent: String?,
        @Parameter(required = false) @QueryParam("group") group: String?,
        @Parameter(required = false) @QueryParam("environment") environment: String?,
        @Parameter(required = false) @QueryParam("instanceOf") instanceOf: String?,
    ): Page<Element> = service.list(
        workspace,
        ElementFilter(
            kind, q, idsParam(ids), externalParam(external), textParam(parent), textParam(group),
            textParam(environment), textParam(instanceOf),
        ),
        PageRequest.of(page, size, sort, ElementService.SORTABLE, "name,asc"),
    )

    @POST
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = Element::class))])
    fun create(@PathParam("workspace") workspace: String, body: ElementCreate): Response =
        Response.status(201)
            .entity(
                service.create(
                    workspace,
                    NewElement(
                        kind, body.name, body.description, body.external, body.technology, body.parent, body.group,
                        body.environment, body.instances, body.instanceOf, body.containerType?.wire, body.technologies,
                    ),
                ),
            )
            .build()

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Element = service.get(workspace, id, kind)

    /** Replaces every editable field: what the body leaves out is cleared, and what cannot be empty must be there. */
    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: ElementUpdate): Element {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.kind != null && body.kind != kind) throw RuediException.invalid("kind", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        if (!kind.isInstance() && body.name == null) throw RuediException.invalid("name", "is required")
        if (kind.canBeExternal() && body.external == null) throw RuediException.invalid("external", "is required")
        if (kind.needsParent() && body.parent.isNullOrBlank()) throw RuediException.invalid("parent", "is required")
        val change = ElementChange(
            version = body.version,
            name = body.name,
            description = body.description ?: "",
            external = body.external,
            // Without the list, the text is the whole answer and its absence clears; beside the list it may be what was read.
            technology = if (body.technologies == null) body.technology ?: "" else body.technology,
            technologies = body.technologies,
            parent = body.parent ?: "",
            group = body.group ?: "",
            instances = body.instances ?: "",
            environment = body.environment,
            instanceOf = body.instanceOf,
            containerType = body.containerType?.wire ?: "",
        )
        return service.update(workspace, id, change, kind)
    }

    @DELETE
    @Path("{id}")
    fun delete(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response {
        service.delete(workspace, id, kind)
        return Response.noContent().build()
    }
}

@Path("/workspaces/{workspace}/model/people")
internal class PeopleResource(service: ElementService) : ElementResource(Kind.PERSON, service)

@Path("/workspaces/{workspace}/model/software-systems")
internal class SoftwareSystemsResource(service: ElementService) : ElementResource(Kind.SOFTWARE_SYSTEM, service)

@Path("/workspaces/{workspace}/model/containers")
internal class ContainersResource(service: ElementService) : ElementResource(Kind.CONTAINER, service)

@Path("/workspaces/{workspace}/model/components")
internal class ComponentsResource(service: ElementService) : ElementResource(Kind.COMPONENT, service)

@Path("/workspaces/{workspace}/model/deployment-nodes")
internal class DeploymentNodesResource(service: ElementService) : ElementResource(Kind.DEPLOYMENT_NODE, service)

@Path("/workspaces/{workspace}/model/infrastructure-nodes")
internal class InfrastructureNodesResource(service: ElementService) : ElementResource(Kind.INFRASTRUCTURE_NODE, service)

@Path("/workspaces/{workspace}/model/software-system-instances")
internal class SoftwareSystemInstancesResource(service: ElementService) : ElementResource(Kind.SOFTWARE_SYSTEM_INSTANCE, service)

@Path("/workspaces/{workspace}/model/container-instances")
internal class ContainerInstancesResource(service: ElementService) : ElementResource(Kind.CONTAINER_INSTANCE, service)
