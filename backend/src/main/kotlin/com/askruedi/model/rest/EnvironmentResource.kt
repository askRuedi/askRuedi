package com.askruedi.model.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.domain.DeploymentEnvironment
import com.askruedi.model.domain.EnvironmentChange
import com.askruedi.model.domain.EnvironmentService
import com.askruedi.model.domain.NewEnvironment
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
import org.eclipse.microprofile.openapi.annotations.media.Schema
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse

@Serializable
data class EnvironmentCreate(val name: String, val description: String? = null)

/** The shape `GET` returns, so a caller can read, change and send back. */
@Serializable
data class EnvironmentUpdate(
    val name: String,
    val description: String? = null,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

@Path("/workspaces/{workspace}/model/deployment-environments")
internal class EnvironmentResource(private val service: EnvironmentService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
    ): Page<DeploymentEnvironment> = service.list(
        workspace, q, idsParam(ids), PageRequest.of(page, size, sort, EnvironmentService.SORTABLE, "name,asc"),
    )

    @POST
    @APIResponse(
        responseCode = "201",
        content = [Content(mediaType = "application/json", schema = Schema(implementation = DeploymentEnvironment::class))],
    )
    fun create(@PathParam("workspace") workspace: String, body: EnvironmentCreate): Response =
        Response.status(201).entity(service.create(workspace, NewEnvironment(body.name, body.description))).build()

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): DeploymentEnvironment =
        service.get(workspace, id)

    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: EnvironmentUpdate): DeploymentEnvironment {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        return service.update(workspace, id, EnvironmentChange(body.version, body.name, body.description ?: ""))
    }

    @DELETE
    @Path("{id}")
    fun delete(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response {
        service.delete(workspace, id)
        return Response.noContent().build()
    }
}
