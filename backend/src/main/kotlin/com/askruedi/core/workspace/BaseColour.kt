package com.askruedi.core.workspace

import com.askruedi.core.web.Validation
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema

/**
 * A base colour for model elements: the app computes the shades per C4 type from it. A
 * workspace has one, green unless chosen otherwise; a group can have its own for what is in
 * it. The list is closed: the app knows the colour behind each name. White and black are
 * special: every type has the same fill, told apart by its border. External elements stay
 * grey whatever the base.
 */
@Serializable
@Schema(enumeration = ["green", "teal", "blue", "violet", "magenta", "red", "amber", "yellow", "white", "black"])
enum class BaseColour(val wire: String) {
    @SerialName("green") GREEN("green"),
    @SerialName("teal") TEAL("teal"),
    @SerialName("blue") BLUE("blue"),
    @SerialName("violet") VIOLET("violet"),
    @SerialName("magenta") MAGENTA("magenta"),
    @SerialName("red") RED("red"),
    @SerialName("amber") AMBER("amber"),
    @SerialName("yellow") YELLOW("yellow"),
    @SerialName("white") WHITE("white"),
    @SerialName("black") BLACK("black");

    companion object {
        /** What the tools' descriptions list. */
        const val NAMES = "green, teal, blue, violet, magenta, red, amber, yellow, white, black"

        fun parse(value: String): BaseColour? = entries.firstOrNull { it.wire == value }

        /** The colour named by [value], none for null or empty; an unknown name is noted in [v]. */
        fun named(v: Validation, value: String?): BaseColour? {
            if (value.isNullOrBlank()) return null
            val colour = parse(value.trim())
            v.check(colour != null, "colour", "must be one of $NAMES")
            return colour
        }
    }
}
