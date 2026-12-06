package com.askruedi.model.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.domain.Element
import com.askruedi.model.domain.ElementChange
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.Location
import com.askruedi.model.domain.NewElement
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

@Serializable
data class ElementCreate(val name: String, val description: String? = null, val location: Location = Location.INTERNAL)

/** The shape `GET` returns, so a caller can read, change and send back. */
@Serializable
data class ElementUpdate(
    val name: String,
    val description: String? = null,
    val location: Location,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val kind: Kind? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

/** People and software systems are the same thing underneath; each gets its own typed resource. */
internal abstract class ElementResource(private val kind: Kind, private val service: ElementService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false) @QueryParam("location") location: String?,
    ): Page<Element> {
        val parsed = location?.takeIf { it.isNotBlank() }?.let {
            Location.parse(it) ?: throw RuediException.invalid("location", "must be internal or external")
        }
        return service.list(
            workspace, kind,
            PageRequest.of(page, size, sort, ElementService.SORTABLE, "name,asc"),
            q, ids?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }, parsed,
        )
    }

    @POST
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = Element::class))])
    fun create(@PathParam("workspace") workspace: String, body: ElementCreate): Response =
        Response.status(201).entity(service.create(workspace, NewElement(kind, body.name, body.description, body.location))).build()

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Element = service.get(workspace, id, kind)

    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: ElementUpdate): Element {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.kind != null && body.kind != kind) throw RuediException.invalid("kind", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        return service.update(workspace, id, ElementChange(body.version, body.name, body.description ?: "", body.location), kind)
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
