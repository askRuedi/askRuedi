package com.askruedi.views.domain

import com.askruedi.model.domain.Kind
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema

/**
 * The four C4 diagrams a view can be. [scopeKind] is what the view is about (none for a landscape),
 * [shows] the kinds of element it may put on a card. The list is closed.
 */
@Serializable
@Schema(enumeration = ["system_landscape", "system_context", "container", "component"])
enum class ViewKind(val wire: String, val label: String, val scopeKind: Kind?, val shows: Set<Kind>) {
    @SerialName("system_landscape")
    SYSTEM_LANDSCAPE("system_landscape", "system landscape", null, setOf(Kind.PERSON, Kind.SOFTWARE_SYSTEM)),

    @SerialName("system_context")
    SYSTEM_CONTEXT("system_context", "system context", Kind.SOFTWARE_SYSTEM, setOf(Kind.PERSON, Kind.SOFTWARE_SYSTEM)),

    @SerialName("container")
    CONTAINER("container", "container diagram", Kind.SOFTWARE_SYSTEM, setOf(Kind.PERSON, Kind.SOFTWARE_SYSTEM, Kind.CONTAINER)),

    @SerialName("component")
    COMPONENT(
        "component", "component diagram", Kind.CONTAINER,
        setOf(Kind.PERSON, Kind.SOFTWARE_SYSTEM, Kind.CONTAINER, Kind.COMPONENT),
    );

    companion object {
        fun parse(value: String): ViewKind? = entries.firstOrNull { it.wire == value }
    }
}

/** The side of a card a line attaches to. */
@Serializable
@Schema(enumeration = ["top", "right", "bottom", "left"])
enum class Side(val wire: String) {
    @SerialName("top") TOP("top"),
    @SerialName("right") RIGHT("right"),
    @SerialName("bottom") BOTTOM("bottom"),
    @SerialName("left") LEFT("left");

    companion object {
        fun parse(value: String): Side? = entries.firstOrNull { it.wire == value }
    }
}

/** What to do with one stored side of a line: keep it as it is, or set it, where null is automatic. */
sealed interface SideChange {
    data object Keep : SideChange
    data class To(val side: Side?) : SideChange
}

/**
 * One line on a view, between two cards. A direct line is one relationship whose two ends are cards;
 * its [id] is the relationship's id. A derived line stands for every other relationship between the same
 * two cards in the same direction; its [id] is `derived:<source>:<target>`. [relationships] are ids, in id order.
 */
@Serializable
data class ViewLine(
    val id: String,
    /** Element id of the card the line starts at. */
    val source: String,
    /** Element id of the card the line ends at. */
    val target: String,
    val relationships: List<String>,
    val derived: Boolean,
    val sourceSide: Side? = null,
    val targetSide: Side? = null,
)

/** A view without its contents: what a list gives. */
@Serializable
data class View(
    val id: String,
    /** Key of the workspace this view belongs to. */
    val workspace: String,
    val kind: ViewKind,
    /** Id of the software system or container the view is about; none for a system landscape. */
    val scope: String?,
    val name: String,
    val description: String?,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

/** A card on a view: the element it shows and the top-left corner of the card, in whole pixels. */
@Serializable
data class ViewElement(val element: String, val x: Int, val y: Int)

/**
 * What the model says about a view that the view does not yet show: elements [add] that fit and are not on it,
 * elements [remove] that the rule put there and no longer fit, and [conflicts], the removals that cannot be dismissed.
 */
@Serializable
data class Pending(
    val add: List<String> = emptyList(),
    val remove: List<String> = emptyList(),
    val conflicts: List<String> = emptyList(),
)

/** A view in full: its fields, the size of a card, its cards and lines, and what is pending. */
@Serializable
data class ViewDetail(
    val id: String,
    val workspace: String,
    val kind: ViewKind,
    val scope: String?,
    val name: String,
    val description: String?,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
    val cardWidth: Int,
    val cardHeight: Int,
    /** Ordered by y, then x, then element id. */
    val elements: List<ViewElement>,
    val lines: List<ViewLine>,
    val pending: Pending,
)

data class NewView(val kind: ViewKind, val scope: String?, val name: String, val description: String? = null)

/**
 * A change to a view's name or description. A null field is left as it is; an empty description clears it.
 * [kind] and [scope] cannot change: when given, they must equal what is stored.
 */
data class ViewChange(
    val version: Int,
    val name: String? = null,
    val description: String? = null,
    val kind: ViewKind? = null,
    val scope: String? = null,
)

/** Which views a list should contain. [element] matches views that show it and views scoped to it. */
data class ViewFilter(
    val kind: ViewKind? = null,
    val scope: String? = null,
    val element: String? = null,
    val q: String? = null,
    val ids: List<String>? = null,
)

/** An element to put on a view, or a card to move: with [x] and [y] it goes there, without them the server places it. */
data class Placement(val element: String, val x: Int? = null, val y: Int? = null)

/** What to do with what the notice reports. */
@Serializable
@Schema(enumeration = ["accept", "dismiss"])
enum class Decision(val wire: String) {
    @SerialName("accept") ACCEPT("accept"),
    @SerialName("dismiss") DISMISS("dismiss");

    companion object {
        fun parse(value: String): Decision? = entries.firstOrNull { it.wire == value }
    }
}

/**
 * What to do with each list of [Pending]; null leaves it as it is. [conflicts] can only be accepted.
 */
data class CatchUp(val add: Decision? = null, val remove: Decision? = null, val conflicts: Decision? = null)
