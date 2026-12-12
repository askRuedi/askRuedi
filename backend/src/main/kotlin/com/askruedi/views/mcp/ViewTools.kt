package com.askruedi.views.mcp

import com.askruedi.core.mcp.McpJson
import com.askruedi.core.mcp.tool
import com.askruedi.core.web.Page
import com.askruedi.core.web.PageRequest
import com.askruedi.core.web.RuediException
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.RelationshipService
import com.askruedi.model.rest.textParam
import com.askruedi.views.domain.CatchUp
import com.askruedi.views.domain.Decision
import com.askruedi.views.domain.Layout
import com.askruedi.views.domain.LineLayout
import com.askruedi.views.domain.LinePlacement
import com.askruedi.views.domain.NewView
import com.askruedi.views.domain.Placement
import com.askruedi.views.domain.Routing
import com.askruedi.views.domain.RoutingChange
import com.askruedi.views.domain.Side
import com.askruedi.views.domain.SideChange
import com.askruedi.views.domain.View
import com.askruedi.views.domain.ViewChange
import com.askruedi.views.domain.ViewDetail
import com.askruedi.views.domain.ViewFilter
import com.askruedi.views.domain.ViewKind
import com.askruedi.views.domain.ViewService
import io.quarkiverse.mcp.server.Tool
import io.quarkiverse.mcp.server.ToolArg
import io.quarkiverse.mcp.server.ToolResponse
import kotlinx.serialization.Serializable

private const val KINDS = "system_landscape, system_context, container or component"
private const val SIDES = "top, right, bottom or left"
private const val POINTS = "0, 25, 50, 75 or 100 on top and bottom, 25, 50 or 75 on left and right"
private const val ROUTINGS = "rounded, orthogonal, straight or curved"
private const val VIEW = "View id"
private const val DECISION = "accept or dismiss; leave it out to leave it as it is."

/** Where one card goes: [x] and [y] are the top-left corner of the card, in whole pixels. */
@Serializable
internal data class CardPosition(val element: String, val x: Int, val y: Int)

/** Where the line of one relationship attaches and how it runs; whatever is left out is automatic. */
@Serializable
internal data class LineAttachment(
    val relationship: String,
    val sourceSide: String? = null,
    val sourceAt: Int? = null,
    val targetSide: String? = null,
    val targetAt: Int? = null,
    val routing: String? = null,
)

/** Views as an agent reaches them. The tools only translate: every rule lives in [ViewService]. */
internal class ViewTools(
    private val service: ViewService,
    private val elements: ElementService,
    private val relationships: RelationshipService,
) {

    @Tool(
        name = "view_list",
        description = "The views of a workspace, a page at a time, without their contents: id, kind, scope, name and version. Narrow it by kind, by scope, or by an element the view shows or is about.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun list(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "Only views of this kind: $KINDS", required = false) kind: String?,
        @ToolArg(description = "Only views about this software system or container (its id)", required = false) scope: String?,
        @ToolArg(description = "Only views that show this element or are about it (its id)", required = false) element: String?,
        @ToolArg(description = "Starts at 1", required = false) page: Int?,
        @ToolArg(description = "Up to ${PageRequest.MAX_SIZE}; default ${PageRequest.DEFAULT_SIZE}", required = false) size: Int?,
    ): ToolResponse = tool {
        val found = service.list(
            workspace,
            ViewFilter(kind = textParam(kind)?.let(::kind), scope = textParam(scope), element = textParam(element)),
            PageRequest.of(page, size, null, ViewService.SORTABLE, "name,asc"),
        )
        McpJson.encodeToString(Page.serializer(View.serializer()), found)
    }

    @Tool(
        name = "view_get",
        description = "One view, compact: its fields, one line per card with id, kind, name and position, one line per line between cards, and what is pending, the changes in the model it has not caught up with yet. A line whose points were set ends in [sides source→target], each side@percent along it or auto; one with a routing of its own adds [routing …].",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun get(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
    ): ToolResponse = tool { outline(workspace, service.get(workspace, view)) }

    @Tool(
        name = "view_create",
        description = "Creates a view, a C4 diagram of part of the model. Everything that fits is put on it and arranged for you. The kind and the scope cannot change afterwards. Read modeling_guide for what each kind shows.",
    )
    fun create(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = "$KINDS") kind: String,
        @ToolArg(description = "Unique among the views of the workspace, compared without regard to case") name: String,
        @ToolArg(description = "Id of what the view is about: a software system for system_context and container, a container for component. Leave out for system_landscape.", required = false) scope: String?,
        @ToolArg(description = "One or two sentences on what the view is for", required = false) description: String?,
    ): ToolResponse = tool { outline(workspace, service.create(workspace, NewView(kind(kind), scope, name, description))) }

    @Tool(name = "view_update", description = "Renames a view or changes its description. Only the fields given change; an empty description clears it. What is on the view needs no version.")
    fun update(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "The version you last read") version: Int,
        @ToolArg(description = "Unique among the views of the workspace, compared without regard to case", required = false) name: String?,
        @ToolArg(description = "At most 2,000 characters; empty clears it", required = false) description: String?,
    ): ToolResponse = tool { outline(workspace, service.update(workspace, view, ViewChange(version, name, description))) }

    @Tool(
        name = "view_delete",
        description = "Deletes a view and what is on it. The model is not touched. This cannot be undone.",
        annotations = Tool.Annotations(destructiveHint = true),
    )
    fun delete(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
    ): ToolResponse = tool {
        service.delete(workspace, view)
        """{"deleted":"$view"}"""
    }

    @Tool(
        name = "view_add_elements",
        description = "Puts elements on a view by hand; each is placed where it overlaps no other card. Only what the view may show is accepted, and nothing is added unless every element is. Adding what was taken off by hand puts it back.",
    )
    fun add(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "Ids of the elements to add") elements: List<String>,
    ): ToolResponse = tool { outline(workspace, service.place(workspace, view, elements.map { Placement(it) })) }

    @Tool(
        name = "view_remove_elements",
        description = "Takes elements off a view by hand. They are not offered again when the view is caught up. Elements not on the view are ignored.",
    )
    fun remove(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "Ids of the elements to take off") elements: List<String>,
    ): ToolResponse = tool { outline(workspace, service.remove(workspace, view, elements)) }

    @Tool(
        name = "view_move_elements",
        description = "Moves cards that are on a view. x and y are the top-left corner of the card, in whole pixels; a card is 240 wide and 128 high. An element that is not on the view is skipped.",
    )
    fun move(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "Where each card goes: a list of objects with element (its id), x and y") positions: List<CardPosition>,
    ): ToolResponse = tool {
        outline(workspace, service.place(workspace, view, positions.map { Placement(it.element, it.x, it.y) }, moveOnly = true))
    }

    @Tool(name = "view_arrange", description = "Arranges every card of a view anew, as when it was created. Positions you set by hand are lost; the points lines attach to and their routing stay.")
    fun arrange(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
    ): ToolResponse = tool { outline(workspace, service.arrange(workspace, view)) }

    @Tool(
        name = "view_catch_up",
        description = "Acts on what view_get lists as pending. add: accept puts the elements on the view, dismiss means they are not offered again. remove: accept takes the elements off, dismiss keeps them as added by hand. conflicts can only be accepted.",
    )
    fun catchUp(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "What to do with the pending additions: $DECISION", required = false) add: String?,
        @ToolArg(description = "What to do with the pending removals: $DECISION", required = false) remove: String?,
        @ToolArg(description = "What to do with the conflicts: accept, which takes those cards off; leave it out to leave them", required = false) conflicts: String?,
    ): ToolResponse = tool {
        val decisions = CatchUp(decision("add", add), decision("remove", remove), decision("conflicts", conflicts))
        outline(workspace, service.catchUp(workspace, view, decisions))
    }

    @Tool(
        name = "view_set_attachment",
        description = "Sets where on its card a relationship's line leaves from and arrives at on this view, and how the line runs. A card has sixteen points: a side and how far along it in percent, from the left or from the top ($POINTS). A side you leave out stays as it is; an empty string puts it back to automatic. routing left out stays; empty is the default. It applies to the line that stands for exactly that relationship. The answer, like view_get, ends such a line in [sides source→target], each side@percent or auto, and [routing …] when it has one.",
    )
    fun setAttachment(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "Id of the relationship") relationship: String,
        @ToolArg(description = "Where the line leaves its source card: $SIDES. Empty means automatic.", required = false) sourceSide: String?,
        @ToolArg(description = "Where the line arrives at its target card: $SIDES. Empty means automatic.", required = false) targetSide: String?,
        @ToolArg(description = "How far along sourceSide, in percent; without it, the middle. Needs sourceSide.", required = false) sourceAt: Int?,
        @ToolArg(description = "How far along targetSide, in percent; without it, the middle. Needs targetSide.", required = false) targetAt: Int?,
        @ToolArg(description = "How the line runs: $ROUTINGS. Empty means the default.", required = false) routing: String?,
    ): ToolResponse = tool {
        val route = when {
            routing == null -> RoutingChange.Keep
            routing.isEmpty() -> RoutingChange.To(null)
            else -> RoutingChange.To(routing(routing))
        }
        outline(workspace, service.attach(workspace, view, relationship, change("source", sourceSide, sourceAt), change("target", targetSide, targetAt), route))
    }

    @Tool(
        name = "view_set_layout",
        description = "Lays a view out in one call: exactly the cards you list, each at its position, and the lines you list attached and routed as given; every other line becomes automatic. A card you leave out is taken off as by hand; one you add must fit the view. Nothing changes unless every entry is fine. Use it to put back a layout you read with view_get.",
    )
    fun setLayout(
        @ToolArg(description = "Workspace key") workspace: String,
        @ToolArg(description = VIEW) view: String,
        @ToolArg(description = "Every card of the view: a list of objects with element (its id), x and y") positions: List<CardPosition>,
        @ToolArg(
            description = "The lines that are not automatic: a list of objects with relationship (its id) and any of sourceSide, sourceAt, targetSide, targetAt and routing, as in view_set_attachment",
            required = false,
        ) lines: List<LineAttachment>?,
    ): ToolResponse = tool {
        val layout = Layout(
            positions.map { Placement(it.element, it.x, it.y) },
            (lines ?: emptyList()).map {
                LinePlacement(
                    it.relationship,
                    LineLayout(it.sourceSide?.let { s -> side("sourceSide", s) }, it.sourceAt, it.targetSide?.let { s -> side("targetSide", s) }, it.targetAt, it.routing?.let(::routing)),
                )
            },
        )
        outline(workspace, service.restore(workspace, view, layout))
    }

    /** The text of [view], with the names and descriptions it needs from the model. */
    private fun outline(workspace: String, view: ViewDetail) =
        viewOutline(view, elements.all(workspace), relationships.all(workspace))

    private fun kind(value: String): ViewKind =
        ViewKind.parse(value) ?: throw RuediException.invalid("kind", "must be $KINDS")

    private fun decision(field: String, value: String?): Decision? = value?.let {
        Decision.parse(it) ?: throw RuediException.invalid(field, "must be one of ${Decision.entries.joinToString(", ") { d -> d.wire }}")
    }

    /** A side left out is kept, an empty string is automatic, anything else must name a side. */
    private fun change(end: String, value: String?, at: Int?): SideChange = when {
        value == null -> if (at == null) SideChange.Keep else throw RuediException.invalid("${end}At", "needs ${end}Side")
        value.isEmpty() -> SideChange.To(null, at)
        else -> SideChange.To(side("${end}Side", value), at)
    }

    private fun side(field: String, value: String): Side =
        Side.parse(value) ?: throw RuediException.invalid(field, "must be $SIDES, or empty for automatic")

    private fun routing(value: String): Routing =
        Routing.parse(value) ?: throw RuediException.invalid("routing", "must be $ROUTINGS, or empty for the default")
}
