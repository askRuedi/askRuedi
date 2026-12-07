package com.askruedi.views.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.rest.idsParam
import com.askruedi.model.rest.textParam
import com.askruedi.views.domain.NewView
import com.askruedi.views.domain.Pending
import com.askruedi.views.domain.View
import com.askruedi.views.domain.ViewChange
import com.askruedi.views.domain.ViewDetail
import com.askruedi.views.domain.ViewElement
import com.askruedi.views.domain.ViewFilter
import com.askruedi.views.domain.ViewKind
import com.askruedi.views.domain.ViewLine
import com.askruedi.views.domain.ViewService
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

/** What a new view needs. A landscape has no [scope]; every other kind needs one. */
@Serializable
data class ViewCreate(val kind: ViewKind, val scope: String? = null, val name: String, val description: String? = null)

/**
 * The shape `GET /{id}` returns, so a caller can read, change and send back. Only [name], [description] and
 * [version] are used; [id], [workspace], [kind] and [scope] must equal the stored values when present;
 * the rest is ignored.
 */
@Serializable
data class ViewUpdate(
    val name: String? = null,
    val description: String? = null,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val kind: ViewKind? = null,
    val scope: String? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
    val cardWidth: Int? = null,
    val cardHeight: Int? = null,
    val elements: List<ViewElement>? = null,
    val lines: List<ViewLine>? = null,
    val pending: Pending? = null,
)

@Path("/workspaces/{workspace}/views")
internal class ViewResource(private val service: ViewService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false, schema = Schema(implementation = ViewKind::class)) @QueryParam("kind") kind: String?,
        @Parameter(required = false) @QueryParam("scope") scope: String?,
        @Parameter(required = false) @QueryParam("element") element: String?,
    ): Page<View> = service.list(
        workspace,
        ViewFilter(kindParam(kind), textParam(scope), textParam(element), q, idsParam(ids)),
        PageRequest.of(page, size, sort, ViewService.SORTABLE, "name,asc"),
    )

    @POST
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = ViewDetail::class))])
    fun create(@PathParam("workspace") workspace: String, body: ViewCreate): Response =
        Response.status(201)
            .entity(service.create(workspace, NewView(body.kind, body.scope, body.name, body.description)))
            .build()

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): ViewDetail = service.get(workspace, id)

    /** Changes name and description; a description left out is cleared. */
    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: ViewUpdate): ViewDetail {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        if (body.name == null) throw RuediException.invalid("name", "is required")
        return service.update(workspace, id, ViewChange(body.version, body.name, body.description ?: "", body.kind, body.scope))
    }

    @DELETE
    @Path("{id}")
    fun delete(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response {
        service.delete(workspace, id)
        return Response.noContent().build()
    }

    private fun kindParam(value: String?): ViewKind? = value?.takeIf { it.isNotBlank() }?.let {
        ViewKind.parse(it) ?: throw RuediException.invalid("kind", "must be one of ${ViewKind.entries.joinToString(", ") { k -> k.wire }}")
    }
}
