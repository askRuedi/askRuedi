package com.askruedi.technology.mcp

import com.askruedi.core.mcp.GuideSection
import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.ICONS
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Radar
import com.askruedi.technology.domain.Technology
import com.askruedi.technology.domain.TechnologyFields
import com.askruedi.technology.domain.TechnologyFilter
import com.askruedi.technology.domain.TechnologyService
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse
import jakarta.inject.Singleton

private val CATEGORIES = Category.entries.joinToString(", ") { it.wire }
private val LIFECYCLES = Lifecycle.entries.joinToString(", ") { it.wire }
private val RADARS = Radar.entries.joinToString(", ") { it.wire }
private const val CATEGORY = "What sort of thing it is: language, framework_library, platform_runtime, data_storage, protocol_integration, tool or other"
private const val LIFECYCLE = "unknown, planned, active, deprecated or retired"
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
        @ToolArg(description = "The name of one of the catalogue's icons; modeling_guide lists them", required = false) icon: String?,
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
        @ToolArg(required = false) icon: String?,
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
- icon: one of ${ICONS.joinToString(", ")}. website: an http or https address.
- description, tags, notes, radarRationale, reviewDate (a date).

Assigning: `technologies` on element_create, element_update, relationship_create and relationship_update is the ordered list of
ids; send the whole list to add, remove or reorder. `technology` on the same tools takes names with commas between and adds
unknown names to the catalogue with nothing but the name. Give one of the two. An id that is not a technology of the
workspace, or one given twice, is refused.

Deleting: a technology that anything has cannot be deleted (technology_in_use). Deprecating or retiring it keeps its assignments.

Tools: `technology_list`, `technology_get`, `technology_create`, `technology_update`, `technology_delete`.
    """.trim()
}
