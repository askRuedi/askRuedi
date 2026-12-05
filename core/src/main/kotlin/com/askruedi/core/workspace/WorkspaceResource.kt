package com.askruedi.core.workspace

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import jakarta.ws.rs.DELETE
import jakarta.ws.rs.GET
import jakarta.ws.rs.POST
import jakarta.ws.rs.PUT
import jakarta.ws.rs.Path
import jakarta.ws.rs.PathParam
import jakarta.ws.rs.QueryParam
import jakarta.ws.rs.core.Response
import kotlinx.serialization.Serializable

@Serializable
data class WorkspaceCreate(val name: String, val key: String? = null, val description: String? = null)

/** The shape `GET` returns, so a caller can read, change and send back. */
@Serializable
data class WorkspaceUpdate(
    val name: String,
    val description: String? = null,
    val version: Int,
    val id: String? = null,
    val key: String? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

@Path("/workspaces")
internal class WorkspaceResource(private val service: WorkspaceService) {

    @GET
    fun list(
        @QueryParam("page") page: Int?,
        @QueryParam("size") size: Int?,
        @QueryParam("sort") sort: String?,
        @QueryParam("q") q: String?,
        @QueryParam("ids") ids: String?,
    ): Page<Workspace> = service.list(
        PageRequest.of(page, size, sort, WorkspaceService.SORTABLE, "name,asc"),
        q,
        ids?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() },
    )

    @POST
    fun create(body: WorkspaceCreate): Response =
        Response.status(201).entity(service.create(NewWorkspace(body.name, body.key, body.description))).build()

    @GET
    @Path("{workspace}")
    fun get(@PathParam("workspace") key: String): Workspace = service.get(key)

    @PUT
    @Path("{workspace}")
    fun update(@PathParam("workspace") key: String, body: WorkspaceUpdate): Workspace {
        val current = service.get(key)
        if (body.key != null && body.key != key) throw RuediException.invalid("key", "cannot change")
        if (body.id != null && body.id != current.id) throw RuediException.invalid("id", "cannot change")
        return service.update(key, WorkspaceChange(body.version, body.name, body.description ?: ""))
    }

    @DELETE
    @Path("{workspace}")
    fun delete(@PathParam("workspace") key: String): Response {
        service.delete(key)
        return Response.noContent().build()
    }
}
