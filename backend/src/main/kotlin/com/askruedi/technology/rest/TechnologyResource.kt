package com.askruedi.technology.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Radar
import com.askruedi.technology.domain.Technology
import com.askruedi.technology.domain.TechnologyFields
import com.askruedi.technology.domain.TechnologyFilter
import com.askruedi.technology.domain.TechnologyMerge
import com.askruedi.technology.domain.TechnologyOwner
import com.askruedi.technology.domain.TechnologyService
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

/** What a new technology may carry. Only the name is required. */
@Serializable
data class TechnologyCreate(
    val name: String,
    val description: String? = null,
    val category: Category? = null,
    val lifecycle: Lifecycle? = null,
    val radar: Radar? = null,
    val icon: String? = null,
    val website: String? = null,
    val aliases: List<String>? = null,
    val tags: List<String>? = null,
    val notes: String? = null,
    val radarRationale: String? = null,
    val reviewDate: String? = null,
)

/** The shape `GET` returns, so a caller can read, change and send back. */
@Serializable
data class TechnologyUpdate(
    val name: String,
    val description: String? = null,
    val category: Category? = null,
    val lifecycle: Lifecycle? = null,
    val radar: Radar? = null,
    val icon: String? = null,
    val website: String? = null,
    val aliases: List<String>? = null,
    val tags: List<String>? = null,
    val notes: String? = null,
    val radarRationale: String? = null,
    val reviewDate: String? = null,
    val version: Int,
    val id: String? = null,
    val workspace: String? = null,
    val elements: Int? = null,
    val relationships: Int? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null,
)

/**
 * Which technologies to merge into the one in the address. `fields` changes the one that stays in
 * the same step: what it leaves out stays as it is. `dryRun` answers what would change and changes nothing.
 */
@Serializable
data class TechnologyMergeRequest(
    val sources: List<String>,
    /** The version of the technology that stays, as last read. Checked when given. */
    val version: Int? = null,
    val fields: TechnologyMergeFields? = null,
    /** Add the names and aliases of the merged technologies to the aliases of the one that stays. */
    val aliases: Boolean = false,
    val dryRun: Boolean = false,
)

@Serializable
data class TechnologyMergeFields(
    val name: String? = null,
    val description: String? = null,
    val category: Category? = null,
    val lifecycle: Lifecycle? = null,
    val radar: Radar? = null,
    val icon: String? = null,
    val website: String? = null,
    val notes: String? = null,
    val radarRationale: String? = null,
    val reviewDate: String? = null,
)

@Serializable
data class TechnologyOwners(val owners: List<TechnologyOwner>)

/** The technology catalogue of a workspace. */
@Path("/workspaces/{workspace}/technologies")
internal class TechnologyResource(private val service: TechnologyService) {

    @GET
    fun list(
        @PathParam("workspace") workspace: String,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
        @Parameter(required = false) @QueryParam("sort") sort: String?,
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("ids") ids: String?,
        @Parameter(required = false) @QueryParam("category") category: String?,
        @Parameter(required = false) @QueryParam("lifecycle") lifecycle: String?,
        @Parameter(required = false) @QueryParam("radar") radar: String?,
        @Parameter(required = false) @QueryParam("inUse") inUse: String?,
    ): Page<Technology> = service.list(
        workspace,
        TechnologyFilter(
            q, ids?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() },
            category?.takeIf { it.isNotBlank() }, lifecycle?.takeIf { it.isNotBlank() }, radar?.takeIf { it.isNotBlank() },
            inUse?.takeIf { it.isNotBlank() }?.let {
                it.toBooleanStrictOrNull() ?: throw RuediException.invalid("inUse", "must be true or false")
            },
        ),
        PageRequest.of(page, size, sort, TechnologyService.SORTABLE, "name,asc"),
    )

    @POST
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = Technology::class))])
    fun create(@PathParam("workspace") workspace: String, body: TechnologyCreate): Response = Response.status(201)
        .entity(
            service.create(
                workspace,
                TechnologyFields(
                    body.name, body.description, body.category?.wire, body.lifecycle?.wire, body.radar?.wire, body.icon,
                    body.website, body.aliases, body.tags, body.notes, body.radarRationale, body.reviewDate,
                ),
            ),
        )
        .build()

    /** Every element and relationship with the technologies it has directly, in order. All usage figures are counted from this. */
    @GET
    @Path("usage")
    fun usage(@PathParam("workspace") workspace: String): TechnologyOwners = TechnologyOwners(service.owners(workspace))

    /** Merges other technologies into this one; see [TechnologyMergeRequest]. All of it or nothing. */
    @POST
    @Path("{id}/merge")
    fun merge(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: TechnologyMergeRequest): TechnologyMerge {
        val fields = body.fields?.let {
            TechnologyFields(
                it.name, it.description, it.category?.wire, it.lifecycle?.wire, it.radar?.wire, it.icon, it.website,
                notes = it.notes, radarRationale = it.radarRationale, reviewDate = it.reviewDate,
            )
        }
        return service.merge(workspace, id, body.sources, body.version, fields, body.aliases, body.dryRun)
    }

    @GET
    @Path("{id}")
    fun get(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Technology = service.get(workspace, id)

    /** Replaces every editable field: what the body leaves out is cleared, or set back to its default. */
    @PUT
    @Path("{id}")
    fun update(@PathParam("workspace") workspace: String, @PathParam("id") id: String, body: TechnologyUpdate): Technology {
        if (body.id != null && body.id != id) throw RuediException.invalid("id", "cannot change")
        if (body.workspace != null && body.workspace != workspace) throw RuediException.invalid("workspace", "cannot change")
        val fields = TechnologyFields(
            body.name, body.description ?: "", body.category?.wire ?: "", body.lifecycle?.wire ?: "", body.radar?.wire ?: "",
            body.icon ?: "", body.website ?: "", body.aliases ?: emptyList(), body.tags ?: emptyList(), body.notes ?: "",
            body.radarRationale ?: "", body.reviewDate ?: "",
        )
        return service.update(workspace, id, body.version, fields)
    }

    /** Refused with `technology_in_use` while an element or a relationship has it. */
    @DELETE
    @Path("{id}")
    fun delete(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response {
        service.delete(workspace, id)
        return Response.noContent().build()
    }
}
