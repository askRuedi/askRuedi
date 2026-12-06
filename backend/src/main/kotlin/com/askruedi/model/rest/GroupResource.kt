package com.askruedi.model.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.domain.Group
import com.askruedi.model.domain.GroupChange
import com.askruedi.model.domain.GroupService
import com.askruedi.model.domain.NewGroup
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
data class GroupCreate(val name: String, val parent: String? = null)

/** The shape `GET` returns, so a caller can read, change and send back. Only the name can change. */
@Serializable
data class GroupUpdate(
    val name: String,
    val parent: String? = null,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

@Path("/workspaces/{workspace}/model/groups")
internal class GroupResource(private val service: GroupService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false, description = "Id of a software system or container, or `none` for the workspace's own groups")
        @QueryParam("parent") parent: String?,
    ): Page<Group> = service.list(
        workspace, textParam(parent), q, idsParam(ids),
        PageRequest.of(page, size, sort, GroupService.SORTABLE, "name,asc"),
    )

    @POST
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = Group::class))])
    fun create(@PathParam("workspace") workspace: String, body: GroupCreate): Response =
        Response.status(201).entity(service.create(workspace, NewGroup(body.name, body.parent))).build()

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Group = service.get(workspace, id)

    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: GroupUpdate): Group {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        return service.update(workspace, id, GroupChange(body.version, body.name, body.parent))
    }

    @DELETE
    @Path("{id}")
    fun delete(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response {
        service.delete(workspace, id)
        return Response.noContent().build()
    }
}
