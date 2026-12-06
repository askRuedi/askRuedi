package com.askruedi.model.domain

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema

/** The C4 abstractions ruedi knows. The list is closed: there is no "custom" kind. */
@Serializable
@Schema(enumeration = ["person", "software_system"])
enum class Kind(val wire: String, val label: String) {
    @SerialName("person") PERSON("person", "person"),
    @SerialName("software_system") SOFTWARE_SYSTEM("software_system", "software system");

    companion object {
        fun parse(value: String): Kind? = entries.firstOrNull { it.wire == value }
    }
}

/** Whether an element is inside or outside the organisation the workspace describes. */
@Serializable
@Schema(enumeration = ["internal", "external"])
enum class Location(val wire: String) {
    @SerialName("internal") INTERNAL("internal"),
    @SerialName("external") EXTERNAL("external");

    companion object {
        fun parse(value: String): Location? = entries.firstOrNull { it.wire == value }
    }
}

@Serializable
data class Element(
    val id: String,
    /** Key of the workspace this element belongs to. */
    val workspace: String,
    val kind: Kind,
    val name: String,
    val description: String?,
    val location: Location,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

data class NewElement(val kind: Kind, val name: String, val description: String? = null, val location: Location = Location.INTERNAL)

/** A change to an element. A null field is left as it is; an empty description clears it. */
data class ElementChange(val version: Int, val name: String? = null, val description: String? = null, val location: Location? = null)
