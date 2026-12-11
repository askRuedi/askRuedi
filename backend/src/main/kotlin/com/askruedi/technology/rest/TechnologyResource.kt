package com.askruedi.technology.rest

import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Radar
import com.askruedi.technology.domain.IconLibrary
import com.askruedi.technology.domain.LibraryIcon
import com.askruedi.technology.domain.Starter
import com.askruedi.technology.domain.Technology
import com.askruedi.technology.domain.TechnologyIcons
import com.askruedi.technology.domain.UploadedIcon
import jakarta.ws.rs.Consumes
import jakarta.ws.rs.Produces
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType
import java.io.InputStream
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
    val starter: String? = null,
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

@Serializable
data class Starters(val items: List<Starter>)

/** The technology catalogue of a workspace. */
@Path("/workspaces/{workspace}/technologies")
internal class TechnologyResource(private val service: TechnologyService, private val icons: TechnologyIcons) {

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

    /**
     * The technologies Ruedi can suggest that this workspace's catalogue does not have yet. They
     * ship with the application and cannot be changed; `q` looks at names, aliases and keywords.
     */
    @GET
    @Path("starters")
    fun starters(@PathParam("workspace") workspace: String, @Parameter(required = false) @QueryParam("q") q: String?): Starters =
        Starters(service.starters(workspace, q))

    /**
     * Adds a starter to the catalogue as an ordinary technology: `201`. When the catalogue has it
     * already, answers that technology, unchanged, with `200`.
     */
    @POST
    @Path("starters/{key}")
    @APIResponse(responseCode = "200", content = [Content(mediaType = "application/json", schema = Schema(implementation = Technology::class))])
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = Technology::class))])
    fun addStarter(@PathParam("workspace") workspace: String, @PathParam("key") key: String): Response {
        val (technology, created) = service.addStarter(workspace, key)
        return Response.status(if (created) 201 else 200).entity(technology).build()
    }

    /**
     * Uploads a picture to use as a technology's icon: the body is the file itself, a PNG or JPEG
     * of at most 2 MiB and 4096 pixels a side. It is stored as a PNG of at most 512 pixels, drawn
     * anew. The answer's `icon` is what a technology of this workspace takes as its `icon`; an
     * upload that no technology is saved with is removed after an hour.
     */
    @POST
    @Path("icons")
    @Consumes("*/*")
    @APIResponse(responseCode = "201", content = [Content(mediaType = "application/json", schema = Schema(implementation = UploadedIcon::class))])
    fun uploadIcon(@PathParam("workspace") workspace: String, body: ByteArray): Response =
        Response.status(201).entity(icons.upload(workspace, body)).build()

    /** An uploaded icon of this workspace, as a PNG. */
    @GET
    @Path("icons/{id}")
    @Produces("image/png")
    @APIResponse(responseCode = "200", content = [Content(mediaType = "image/png", schema = Schema(type = SchemaType.STRING, format = "binary"))])
    fun icon(@PathParam("workspace") workspace: String, @PathParam("id") id: String): Response =
        // An upload never changes under its id, so a browser may keep it; it is the workspace's own, so nothing shared may.
        picture(icons.open(workspace, id), "private, max-age=31536000, immutable")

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

/**
 * A picture, served so that a browser can only ever show it: its type is fixed and not to be
 * guessed, and should it be opened on its own it may run and load nothing.
 */
internal fun picture(content: InputStream, cache: String, type: String = "image/png"): Response = Response.ok(content, type)
    .header("Cache-Control", cache)
    .header("X-Content-Type-Options", "nosniff")
    .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
    .header("Content-Disposition", "inline")
    .build()

/** The logos that ship with Ruedi, for a technology's icon. The same for every workspace. */
@Path("/technology-icons")
internal class IconLibraryResource {

    /** A page of the library; `q` looks at names and at the other words a logo is found by. */
    @GET
    fun list(
        @Parameter(required = false) @QueryParam("q") q: String?,
        @Parameter(required = false) @QueryParam("page") page: Int?,
        @Parameter(required = false) @QueryParam("size") size: Int?,
    ): Page<LibraryIcon> {
        val request = PageRequest.of(page, size, null, setOf("name"), "name,asc")
        return IconLibrary.search(q, request.page, request.size)
    }

    /** The drawing of one logo: `/technology-icons/devicon/angular.svg`. */
    @GET
    @Path("devicon/{key}.svg")
    @Produces("image/svg+xml")
    @APIResponse(responseCode = "200", content = [Content(mediaType = "image/svg+xml", schema = Schema(type = SchemaType.STRING, format = "binary"))])
    fun svg(@PathParam("key") key: String): Response =
        picture(IconLibrary.svg(key) ?: throw RuediException.notFound("icon", key), "public, max-age=86400", "image/svg+xml")
}
