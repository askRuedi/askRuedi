package com.askruedi.model.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.domain.NewRelationship
import com.askruedi.model.domain.Relationship
import com.askruedi.model.domain.RelationshipChange
import com.askruedi.model.domain.RelationshipFilter
import com.askruedi.model.domain.RelationshipService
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
data class RelationshipCreate(
    val source: String,
    val target: String,
    val description: String? = null,
    /** Ids of technologies of the workspace, in order. */
    val technologies: List<String>? = null,
    /** Their names with commas between: the older way to say it. A name the catalogue does not have is added to it. */
    val technology: String? = null,
)

/** The shape `GET` returns, so a caller can read, change and send back. */
@Serializable
data class RelationshipUpdate(
    val source: String,
    val target: String,
    val description: String? = null,
    /** Ids of technologies of the workspace, in order. */
    val technologies: List<String>? = null,
    /** Their names with commas between: the older way to say it. A name the catalogue does not have is added to it. */
    val technology: String? = null,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

@Path("/workspaces/{workspace}/model/relationships")
internal class RelationshipResource(private val service: RelationshipService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false) @QueryParam("source") source: String?,
        @Parameter(required = false) @QueryParam("target") target: String?,
        @Parameter(required = false) @QueryParam("element") element: String?,
    ): Page<Relationship> = service.list(
        workspace,
        RelationshipFilter(textParam(source), textParam(target), textParam(element), q, idsParam(ids)),
        PageRequest.of(page, size, sort, RelationshipService.SORTABLE, "description,asc"),
    )

    @POST
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = Relationship::class))])
    fun create(@PathParam("workspace") workspace: String, body: RelationshipCreate): Response =
        Response.status(201)
            .entity(service.create(workspace, NewRelationship(body.source, body.target, body.description, body.technology, body.technologies)))
            .build()

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Relationship = service.get(workspace, id)

    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: RelationshipUpdate): Relationship {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        val change = RelationshipChange(
            body.version, body.source, body.target, body.description ?: "",
            // Without the list, the text is the whole answer and its absence clears; beside the list it may be what was read.
            if (body.technologies == null) body.technology ?: "" else body.technology,
            body.technologies,
        )
        return service.update(workspace, id, change)
    }

    @DELETE
    @Path("{id}")
    fun delete(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response {
        service.delete(workspace, id)
        return Response.noContent().build()
    }
}
