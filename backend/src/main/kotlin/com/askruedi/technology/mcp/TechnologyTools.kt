package com.askruedi.technology.mcp

import com.askruedi.core.mcp.GuideSection
import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.ICONS
import com.askruedi.technology.domain.IconLibrary
import com.askruedi.technology.domain.LibraryIcon
import com.askruedi.technology.domain.Starter
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Radar
import com.askruedi.technology.domain.Technology
import com.askruedi.technology.domain.TechnologyFields
import com.askruedi.technology.domain.TechnologyFilter
import com.askruedi.technology.domain.TechnologyMerge
import com.askruedi.technology.domain.TechnologyOwner
import com.askruedi.technology.domain.TechnologyService
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse
import jakarta.inject.Singleton
import kotlinx.serialization.builtins.ListSerializer

private val CATEGORIES = Category.entries.joinToString(", ") { it.wire }
private val LIFECYCLES = Lifecycle.entries.joinToString(", ") { it.wire }
private val RADARS = Radar.entries.joinToString(", ") { it.wire }
private const val CATEGORY = "What sort of thing it is: language, framework_library, platform_runtime, data_storage, protocol_integration, tool or other"
private const val LIFECYCLE = "unknown, planned, active, deprecated or retired"
private const val ICON = "A logo of the icon library as technology_icon_list gives it (devicon:postgresql), or a picture already uploaded to this workspace through the app (upload:<id>)"
private const val RADAR = "The recommendation: unclassified, adopt, trial, assess or hold"

internal class TechnologyTools(private val service: TechnologyService) {

    @Tool(
        name = "technology_list",
        description = "The technology catalogue of a workspace, a page at a time: every technology with its id, its metadata and how many elements and relationships have it. `q` looks at names and aliases; an alias that several technologies share finds all of them.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun list(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Only names or aliases containing this text", required = false) q: String?,
        @ToolArg(description = "Only this category: $CATEGORY", required = false) category: String?,
        @ToolArg(description = "Only this lifecycle state: $LIFECYCLE", required = false) lifecycle: String?,
        @ToolArg(description = "Only this recommendation: unclassified, adopt, trial, assess or hold", required = false) radar: String?,
        @ToolArg(description = "true: only technologies something has; false: only unused ones", required = false) inUse: Boolean?,
        @ToolArg(description = "Starts at 1", required = false) page: Int?,
        @ToolArg(description = "Up to ${PageRequest.MAX_SIZE}; default ${PageRequest.DEFAULT_SIZE}", required = false) size: Int?,
    ): ToolResponse = tool {
        val found = service.list(
            workspace, TechnologyFilter(q, null, category, lifecycle, radar, inUse),
            PageRequest.of(page, size, null, TechnologyService.SORTABLE, "name,asc"),
        )
        McpJson.encodeToString(Page.serializer(Technology.serializer()), found)
    }

    @Tool(name = "technology_get", description = "One technology in full.", annotations = Tool.Annotations(readOnlyHint = true))
    fun get(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Technology id") id: String,
    ): ToolResponse = tool { json(service.get(workspace, id)) }

    @Tool(name = "technology_create", description = "Adds a technology to the workspace's catalogue. Only the name is required. Look with technology_list first: a technology exists once, and \"Kotlin\" and \"kotlin\" are the same name. Assign it with `technologies` on an element or a relationship.")
    fun create(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Unique in the catalogue, compared without regard to case; no comma. A version belongs to the name: 'PostgreSQL 16'.") name: String,
        @ToolArg(required = false) description: String?,
        @ToolArg(description = CATEGORY, required = false) category: String?,
        @ToolArg(description = "$LIFECYCLE. Defaults to unknown.", required = false) lifecycle: String?,
        @ToolArg(description = "$RADAR. Defaults to unclassified.", required = false) radar: String?,
        @ToolArg(description = "Why it has this recommendation", required = false) radarRationale: String?,
        @ToolArg(description = "When to look at it again, as a date: 2027-06-30", required = false) reviewDate: String?,
        @ToolArg(description = "Its website or documentation, starting with http:// or https://", required = false) website: String?,
        @ToolArg(description = ICON, required = false) icon: String?,
        @ToolArg(description = "Other names it is found by", required = false) aliases: List<String>?,
        @ToolArg(required = false) tags: List<String>?,
        @ToolArg(required = false) notes: String?,
    ): ToolResponse = tool {
        val fields = TechnologyFields(name, description, category, lifecycle, radar, icon, website, aliases, tags, notes, radarRationale, reviewDate)
        json(service.create(workspace, fields))
    }

    @Tool(name = "technology_update", description = "Changes a technology. Only the fields given change; an empty text or list clears a field, an empty lifecycle or radar sets it back to unknown or unclassified. Its id stays, so a new name shows everywhere the technology is assigned. Setting it to deprecated or retired leaves its assignments as they are.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Technology id") id: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(required = false) name: String?,
        @ToolArg(required = false) description: String?,
        @ToolArg(description = CATEGORY, required = false) category: String?,
        @ToolArg(description = LIFECYCLE, required = false) lifecycle: String?,
        @ToolArg(description = RADAR, required = false) radar: String?,
        @ToolArg(required = false) radarRationale: String?,
        @ToolArg(description = "A date: 2027-06-30", required = false) reviewDate: String?,
        @ToolArg(required = false) website: String?,
        @ToolArg(description = "$ICON. Empty for none.", required = false) icon: String?,
        @ToolArg(description = "The whole list", required = false) aliases: List<String>?,
        @ToolArg(description = "The whole list", required = false) tags: List<String>?,
        @ToolArg(required = false) notes: String?,
    ): ToolResponse = tool {
        val fields = TechnologyFields(name, description, category, lifecycle, radar, icon, website, aliases, tags, notes, radarRationale, reviewDate)
        json(service.update(workspace, id, version, fields))
    }

    @Tool(
        name = "technology_delete",
        description = "Removes a technology that no element and no relationship has. One that is assigned is refused (code technology_in_use): take it off its owners first, or set its lifecycle to retired. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Technology id") id: String,
    ): ToolResponse = tool {
        service.delete(workspace, id)
        """{"deleted":"$id"}"""
    }

    @Tool(
        name = "technology_usage",
        description = "Who has which technology: every element and relationship of the workspace with the ids of the technologies assigned to it directly, in its order, and the software systems it belongs to. Nothing is rolled up or inferred: a system does not have its containers' technologies. With `technology`, only the owners of that one. Count distinct owners for usage; owners that share two technologies are co-assignments.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun usage(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Only owners that have this technology id", required = false) technology: String?,
    ): ToolResponse = tool {
        if (technology != null) service.get(workspace, technology)
        val owners = service.owners(workspace).filter { technology == null || technology in it.technologies }
        McpJson.encodeToString(ListSerializer(TechnologyOwner.serializer()), owners)
    }

    @Tool(
        name = "technology_merge",
        description = "Merges technologies that are the same thing (\"Postgres\", \"PostgreSQL\") into one: every element and relationship that has a source gets the target in its place, once, at the earliest position, and the sources leave the catalogue. All of it or nothing, within one workspace. Call it with dryRun first: the answer counts the assignments and owners affected and lists `conflicts`, the fields in which a source says something else than the target. The target keeps its own metadata unless you pass other values here. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun merge(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Id of the technology that stays") target: String,
        @ToolArg(description = "Ids of the technologies to merge into it") sources: List<String>,
        @ToolArg(description = "true: change nothing, answer what would change", required = false) dryRun: Boolean?,
        @ToolArg(description = "The target's version as last read; checked when given", required = false) version: Int?,
        @ToolArg(description = "true: add the sources' names and aliases to the target's aliases", required = false) aliases: Boolean?,
        @ToolArg(description = "New $CATEGORY for the target", required = false) category: String?,
        @ToolArg(description = "New lifecycle for the target: $LIFECYCLE", required = false) lifecycle: String?,
        @ToolArg(description = "New recommendation for the target: unclassified, adopt, trial, assess or hold", required = false) radar: String?,
        @ToolArg(description = "New description for the target", required = false) description: String?,
    ): ToolResponse = tool {
        val fields = TechnologyFields(description = description, category = category, lifecycle = lifecycle, radar = radar)
            .takeIf { it != TechnologyFields() }
        val merge = service.merge(workspace, target, sources, version, fields, aliases == true, dryRun == true)
        McpJson.encodeToString(TechnologyMerge.serializer(), merge)
    }

    @Tool(
        name = "technology_starter_list",
        description = "The well-known technologies Ruedi can add to this workspace's catalogue ready-made, with name, category, logo, description, website and aliases: those the catalogue does not have yet. They ship with Ruedi and cannot be changed. Look here before technology_create: adding a starter gives the technology its logo.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun starters(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Only names, aliases or keywords containing this text", required = false) q: String?,
    ): ToolResponse = tool { McpJson.encodeToString(ListSerializer(Starter.serializer()), service.starters(workspace, q)) }

    @Tool(
        name = "technology_starter_add",
        description = "Adds a starter to the workspace's catalogue as an ordinary technology (lifecycle unknown, radar unclassified) and answers it; assign its id with `technologies`. If the catalogue already has that technology, answers the existing one unchanged: nothing is overwritten and nothing is added twice.",
    )
    fun addStarter(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "The starter's key from technology_starter_list") starter: String,
    ): ToolResponse = tool { json(service.addStarter(workspace, starter).first) }

    @Tool(
        name = "technology_icon_list",
        description = "The logos of the icon library, a page at a time. An entry's `icon` (devicon:postgresql) is what technology_create and technology_update take as `icon`.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun icons(
        @ToolArg(description = "Only names or other words containing this text", required = false) q: String?,
        @ToolArg(description = "Starts at 1", required = false) page: Int?,
        @ToolArg(description = "Up to ${PageRequest.MAX_SIZE}; default ${PageRequest.DEFAULT_SIZE}", required = false) size: Int?,
    ): ToolResponse = tool {
        val request = PageRequest.of(page, size, null, setOf("name"), "name,asc")
        McpJson.encodeToString(Page.serializer(LibraryIcon.serializer()), IconLibrary.search(q, request.page, request.size))
    }

    private fun json(t: Technology) = McpJson.encodeToString(Technology.serializer(), t)
}

/** The Technology module's part of `modeling_guide`. */
@Singleton
internal class TechnologyGuide : GuideSection {
    override val order = 25
    override val title = "Technologies"

    override fun text(): String = """
Each workspace has a technology catalogue. A technology exists once there and is referred to by id from every element and
relationship that has it, so its name is spelt one way and a rename shows everywhere.
- name: required, unique in the catalogue without regard to case, at most ${TechnologyService.MAX_NAME} characters, no comma.
  A version is part of the name ("PostgreSQL 16" and "PostgreSQL 17" are two technologies).
- category (optional): $CATEGORIES.
- lifecycle: $LIFECYCLES; unknown unless said. radar: $RADARS; unclassified unless said. The two are
  independent, and neither is derived from how much a technology is used.
- aliases: other names it is found by. Two technologies may share an alias; a search for it shows both, and writing that
  alias as an element's `technology` is refused until the name says which one is meant.
- icon: a reference, never markup or an address. A logo of the icon library (`technology_icon_list`, for example
  devicon:postgresql), a picture uploaded to the workspace in the app (upload:<id>; files cannot be uploaded over MCP), or a
  generic icon: ${ICONS.joinToString(", ")}. None is fine: the app then shows the name's initial.
- website: an http or https address.
- description, tags, notes, radarRationale, reviewDate (a date).

Starters: `technology_starter_list` shows well-known technologies the catalogue does not have yet, and
`technology_starter_add` adds one with its logo and basic facts. Prefer it to `technology_create` for a technology it knows.
A starter says nothing about lifecycle or radar, and adding it twice gives the one technology.

Assigning: `technologies` on element_create, element_update, relationship_create and relationship_update is the ordered list of
ids; send the whole list to add, remove or reorder. `technology` on the same tools takes names with commas between and adds
unknown names to the catalogue with nothing but the name. Give one of the two. An id that is not a technology of the
workspace, or one given twice, is refused.

Deleting: a technology that anything has cannot be deleted (technology_in_use). Deprecating or retiring it keeps its assignments.

Usage: `technology_usage` lists every element and relationship with the technologies it has directly. A technology's usage is
the number of distinct owners; nothing is rolled up to parents or inferred from descriptions. Unused is not wrong: it may be planned.

Merging: `technology_merge` makes one technology of several that mean the same. Nothing is merged on its own, however alike
two names are. Run it with dryRun first and read `conflicts`; the target keeps its metadata unless the call says otherwise.

Tools: `technology_list`, `technology_get`, `technology_create`, `technology_update`, `technology_delete`, `technology_usage`,
`technology_merge`, `technology_starter_list`, `technology_starter_add`, `technology_icon_list`.
    """.trim()
}
