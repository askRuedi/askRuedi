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
