package com.askruedi.views.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.rest.idsParam
import com.askruedi.model.rest.textParam
import com.askruedi.views.domain.CatchUp
import com.askruedi.views.domain.Decision
import com.askruedi.views.domain.Layout
import com.askruedi.views.domain.LineLayout
import com.askruedi.views.domain.LinePlacement
import com.askruedi.views.domain.NewView
import com.askruedi.views.domain.Pending
import com.askruedi.views.domain.Placement
import com.askruedi.views.domain.Routing
import com.askruedi.views.domain.Side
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

/** One element to put on a view or move: without [x] and [y] the server places it. */
@Serializable
data class ViewElementEntry(val element: String, val x: Int? = null, val y: Int? = null)

/** Elements to put on a view or move. With [move], an element that is not on the view is skipped. */
@Serializable
data class ViewElementsPut(val elements: List<ViewElementEntry>, val move: Boolean = false)

/** What to do with each list the notice reports: `accept` or `dismiss`; left out, it stays as it is. */
@Serializable
data class ViewCatchUp(
    @field:Schema(implementation = Decision::class) val add: String? = null,
    @field:Schema(implementation = Decision::class) val remove: String? = null,
    @field:Schema(enumeration = ["accept"]) val conflicts: String? = null,
)

/**
 * Where a relationship's line attaches to its cards and how it runs; whatever is left out or null is
 * automatic. A point is a side and how far along it in percent, from the left or from the top: 0, 25, 50, 75
 * or 100 on top and bottom, 25, 50 or 75 on left and right; without the percentage it is the middle.
 */
@Serializable
data class ViewSides(
    @field:Schema(implementation = Side::class) val sourceSide: String? = null,
    @field:Schema(implementation = Side::class) val targetSide: String? = null,
    val sourceAt: Int? = null,
    val targetAt: Int? = null,
    @field:Schema(implementation = Routing::class) val routing: String? = null,
)

/** One line of a layout: the relationship it stands for, and its [ViewSides]. */
@Serializable
data class ViewLayoutLine(
    val relationship: String,
    @field:Schema(implementation = Side::class) val sourceSide: String? = null,
    @field:Schema(implementation = Side::class) val targetSide: String? = null,
    val sourceAt: Int? = null,
    val targetAt: Int? = null,
    @field:Schema(implementation = Routing::class) val routing: String? = null,
)

/** A whole layout: every card of the view with its position, and the lines that are not automatic. */
@Serializable
data class ViewLayout(val elements: List<ViewElement>, val lines: List<ViewLayoutLine> = emptyList())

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

    /** Puts elements on the view, or moves cards already on it. */
    @PUT
    @Path("{id}/elements")
    fun place(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: ViewElementsPut): ViewDetail =
        service.place(workspace, id, body.elements.map { Placement(it.element, it.x, it.y) }, body.move)

    /** Takes the elements named by `ids` off the view. */
    @DELETE
    @Path("{id}/elements")
    fun remove(
        @PathParam("workspace") workspace: String,
        @PathParam("id") id: String,
        @Parameter(description = "Element ids, comma-separated") @QueryParam("ids") ids: String?,
    ): ViewDetail = service.remove(workspace, id, idsParam(ids) ?: emptyList())

    /** Arranges every card anew. */
    @POST
    @Path("{id}/arrange")
    fun arrange(@PathParam("workspace") workspace: String, @PathParam("id") id: String): ViewDetail = service.arrange(workspace, id)

    /** Accepts or dismisses what the notice reports. */
    @POST
    @Path("{id}/catch-up")
    fun catchUp(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: ViewCatchUp): ViewDetail =
        service.catchUp(workspace, id, CatchUp(decision("add", body.add), decision("remove", body.remove), decision("conflicts", body.conflicts)))

    /** Sets the sides a relationship's line attaches to on this view. */
    @PUT
    @Path("{id}/relationships/{relationship}")
    fun attach(
        @PathParam("workspace") workspace: String,
        @PathParam("id") id: String,
        @PathParam("relationship") relationship: String,
        body: ViewSides,
    ): ViewDetail = service.attach(workspace, id, relationship, lineLayout("", body.sourceSide, body.sourceAt, body.targetSide, body.targetAt, body.routing))

    /**
     * Makes the view look as the layout says: exactly these cards at these positions, these lines attached
     * and routed as given, every other line automatic. What an import of an exported view sends.
     */
    @PUT
    @Path("{id}/layout")
    fun restore(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: ViewLayout): ViewDetail =
        service.restore(
            workspace, id,
            Layout(
                body.elements.map { Placement(it.element, it.x, it.y) },
                body.lines.mapIndexed { i, line ->
                    LinePlacement(line.relationship, lineLayout("lines[$i].", line.sourceSide, line.sourceAt, line.targetSide, line.targetAt, line.routing))
                },
            ),
        )

    private fun lineLayout(prefix: String, sourceSide: String?, sourceAt: Int?, targetSide: String?, targetAt: Int?, routing: String?) = LineLayout(
        side("${prefix}sourceSide", sourceSide), sourceAt, side("${prefix}targetSide", targetSide), targetAt,
        routing?.let { Routing.parse(it) ?: throw RuediException.invalid("${prefix}routing", "must be one of ${Routing.entries.joinToString(", ") { r -> r.wire }}") },
    )

    private fun decision(field: String, value: String?): Decision? = value?.let {
        Decision.parse(it) ?: throw RuediException.invalid(field, "must be one of ${Decision.entries.joinToString(", ") { d -> d.wire }}")
    }

    private fun side(field: String, value: String?): Side? = value?.let {
        Side.parse(it) ?: throw RuediException.invalid(field, "must be one of ${Side.entries.joinToString(", ") { s -> s.wire }}")
    }

    private fun kindParam(value: String?): ViewKind? = value?.takeIf { it.isNotBlank() }?.let {
        ViewKind.parse(it) ?: throw RuediException.invalid("kind", "must be one of ${ViewKind.entries.joinToString(", ") { k -> k.wire }}")
    }
}
