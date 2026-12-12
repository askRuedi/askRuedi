package com.askruedi.views.mcp

import com.askruedi.core.mcp.GuideSection
import com.askruedi.views.domain.Arranger
import com.askruedi.views.domain.Decision
import com.askruedi.views.domain.Side
import com.askruedi.views.domain.ViewKind
import com.askruedi.views.domain.ViewService
import jakarta.inject.Singleton

/** The Views module's part of `modeling_guide`. Its lists come from the constants the code enforces. */
@Singleton
internal class ViewsGuide : GuideSection {
    override val order = 30
    override val title = "Views (C4 diagrams)"

    override fun text(): String {
        val kinds = ViewKind.entries.joinToString("\n") { kind ->
            val scope = kind.scopeKind?.let { "scope: a ${it.wire}" } ?: "no scope"
            "- ${kind.wire}: $scope; may show ${kind.shows.joinToString(", ") { it.wire }}"
        }
        return """
A view is a saved C4 diagram of part of a workspace's model. It does not copy the model: it says which elements are drawn
as cards, and where. The names, descriptions and relationships on it always come from the model.

Kinds: ${ViewKind.entries.joinToString(", ") { it.wire }}. The list is closed, and the kind and the scope cannot change after creation.
$kinds
A view is about its scope, which is drawn as the frame around the cards and is never a card itself (a system_context is the
exception: its scope is always on it). Neither is anything the scope sits inside.

What fits: `view_create` puts on the new view exactly what fits, and arranges it. Several views may have the same kind and scope.
- system_landscape: every person and every software system.
- system_context: the scope, and every person and other software system connected to it.
- container: every container of the scope, and every person and other software system connected to one of them.
- component: every component of the scope, every other container of the same software system, and every person and other
  software system connected to one of those components.
"Connected" is read from the model's relationships. The primary elements are the scope itself on a system_context, the
scope's containers on a container view and the scope's components on a component view. A relationship counts when one end
is a primary element or inside one, and the other end is neither. So on a container or component view a relationship that
ends at the scope itself counts for nothing: it does not make its other end fit. The other end is shown as the nearest thing the view may show: the person or software
system it is or sits in, and on a component view the container of the same software system it is or sits in. So a component
that calls a software system makes that software system fit the context and container views of its own software system.

The notice: nothing in the model changes a view by itself. `view_get` lists what is pending.
- add: elements that now fit and are not on the view. Elements you took off by hand are not offered again.
- remove: elements the rule put there that no longer fit.
- conflict: a card that now sits inside another card of the view (it moved in the model), or is an ancestor of the scope.
  Nothing is ever on a view together with one of its ancestors.
`view_catch_up` takes `add`, `remove` and `conflicts`, each ${Decision.entries.joinToString(" or ") { it.wire }}; a list left out stays as it is.
Accepting `add` puts the elements on, placed where they overlap nothing; accepting `remove` takes them off. Dismissing `add`
means "never offer these"; dismissing `remove` keeps them as added by hand. Conflicts can only be accepted.

Lines are worked out from the model's relationships each time the view is read; you do not create them. Each end of a
relationship is shown at the nearest of itself and its ancestors that is a card; with no card at either end there is no line.
- A relationship whose two ends are both cards is a direct line, one line per relationship.
- The other relationships between the same two cards in the same direction make one derived line. It carries the description
  when it stands for one relationship, and "N relationships" when for several.
- A derived line is not shown where a direct line runs between the same two cards in the same direction.
To add a line to a view, create the relationship in the model with `relationship_create`, between elements that are both on the
view or inside cards that are. `view_set_attachment` chooses the side of its card a line leaves from or arrives at (${Side.entries.joinToString(", ") { it.wire }})
and how far along that side, one of sixteen points of the card, and how that one line runs. `view_set_layout` sets every position and every line at once.

Rules Ruedi enforces, each as an error:
1. A view shows only the kinds of element its row above allows. A deployment element is never on a view.
2. An element is never on a view together with one of its ancestors. On a container or component view the scope, or what the
   scope sits inside, is never a card; the scope of a system_context is always a card and cannot be taken off.
3. name is required, at most ${ViewService.MAX_NAME} characters, and unique among the views of the workspace ("Context" and "context" are the same name).
   description is at most ${ViewService.MAX_DESCRIPTION} characters.
4. Adding elements is all or nothing: one that does not fit refuses the call, and the error names it.
5. `view_update` needs the version you read. Changing what is on a view, where, and the sides of lines needs no version and does not raise it.
6. Deleting an element from the model takes it off every view and deletes the views about it or about anything inside it.
   Deleting a view leaves the model alone.

Positions are whole numbers: the top-left corner of a card, which is ${Arranger.CARD_WIDTH} wide and ${Arranger.CARD_HEIGHT} high.
`view_get` shows them. The server places new cards where they overlap nothing and never moves the ones already there, except
for `view_arrange`, which arranges them all anew, top to bottom along the relationships.

Workflow: build the model first (`model_outline` to see it), then `view_create`, read the outline it returns, and adjust:
`view_add_elements`, `view_remove_elements`, `view_move_elements`, `view_arrange`. After the model changes, `view_get` again and
`view_catch_up`. `view_list` finds views (by kind, scope or an element they show), `view_update` renames, `view_delete` removes.
        """.trim()
    }
}
