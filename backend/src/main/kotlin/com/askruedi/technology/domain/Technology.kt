package com.askruedi.technology.domain

import com.askruedi.core.text.nameKey
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema

/** What sort of thing a technology is. Optional: a technology may have no category. */
@Serializable
@Schema(enumeration = ["language", "framework_library", "platform_runtime", "data_storage", "protocol_integration", "tool", "other"])
enum class Category(val wire: String) {
    @SerialName("language") LANGUAGE("language"),
    @SerialName("framework_library") FRAMEWORK_LIBRARY("framework_library"),
    @SerialName("platform_runtime") PLATFORM_RUNTIME("platform_runtime"),
    @SerialName("data_storage") DATA_STORAGE("data_storage"),
    @SerialName("protocol_integration") PROTOCOL_INTEGRATION("protocol_integration"),
    @SerialName("tool") TOOL("tool"),
    @SerialName("other") OTHER("other"),
}

/** Where a technology stands in its life here. It says nothing about the radar, and the radar nothing about it. */
@Serializable
@Schema(enumeration = ["unknown", "planned", "active", "deprecated", "retired"])
enum class Lifecycle(val wire: String) {
    @SerialName("unknown") UNKNOWN("unknown"),
    @SerialName("planned") PLANNED("planned"),
    @SerialName("active") ACTIVE("active"),
    @SerialName("deprecated") DEPRECATED("deprecated"),
    @SerialName("retired") RETIRED("retired"),
}

/** What the organisation recommends about a technology. */
@Serializable
@Schema(enumeration = ["unclassified", "adopt", "trial", "assess", "hold"])
enum class Radar(val wire: String) {
    @SerialName("unclassified") UNCLASSIFIED("unclassified"),
    @SerialName("adopt") ADOPT("adopt"),
    @SerialName("trial") TRIAL("trial"),
    @SerialName("assess") ASSESS("assess"),
    @SerialName("hold") HOLD("hold"),
}

/**
 * The pictures a technology can have. The list is closed and holds names only, which the app
 * draws from its own icon set: no markup and no address ever comes from a caller.
 */
val ICONS = listOf(
    "code", "braces", "terminal", "package", "puzzle", "layers", "box", "server", "cpu", "cloud", "database",
    "hard_drive", "network", "globe", "radio", "mail", "message", "workflow", "shield", "lock", "key", "wrench",
    "gauge", "smartphone", "monitor", "bot",
)

/** One entry of a workspace's technology catalogue. */
@Serializable
data class Technology(
    val id: String,
    /** Key of the workspace whose catalogue it is in. */
    val workspace: String,
    /** Unique in the catalogue without regard to case. It has no comma: a comma separates names. */
    val name: String,
    val description: String?,
    val category: Category?,
    val lifecycle: Lifecycle,
    val radar: Radar,
    /** One of the icon names the catalogue knows. */
    val icon: String?,
    /** An http or https address: its website or documentation. */
    val website: String?,
    /** Other names it is found by. Two technologies may share one; a search then shows both. */
    val aliases: List<String>,
    val tags: List<String>,
    val notes: String?,
    /** Why it stands on the radar where it does. */
    val radarRationale: String?,
    /** When to look at it again, as a date: 2027-06-30. */
    val reviewDate: String?,
    /** How many elements and relationships have it, counted now. */
    val elements: Int,
    val relationships: Int,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

/** The fields a caller may set. In a change, null leaves a field as it is and an empty value clears it. */
data class TechnologyFields(
    val name: String? = null,
    val description: String? = null,
    val category: String? = null,
    val lifecycle: String? = null,
    val radar: String? = null,
    val icon: String? = null,
    val website: String? = null,
    val aliases: List<String>? = null,
    val tags: List<String>? = null,
    val notes: String? = null,
    val radarRationale: String? = null,
    val reviewDate: String? = null,
)

/** Which technologies a list should contain. A null field does not narrow it. [q] looks at names and aliases. */
data class TechnologyFilter(
    val q: String? = null,
    val ids: List<String>? = null,
    val category: String? = null,
    val lifecycle: String? = null,
    val radar: String? = null,
    val inUse: Boolean? = null,
)

/** How many elements and relationships have one technology. */
data class Usage(val elements: Int = 0, val relationships: Int = 0)

/**
 * What the modules that assign technologies tell the catalogue: who has which. Model implements
 * it. Called inside the catalogue's transaction.
 */
interface TechnologyUsers {
    /** By technology id; a technology nobody has may be missing. */
    fun usage(workspaceId: String): Map<String, Usage>
}

/**
 * The names in a text that lists technologies as it was written before the catalogue: split at
 * every comma and nowhere else, trimmed, without the empty ones, each once (the first spelling
 * wins, compared without regard to case), in the order written. "PostgreSQL 16" and "JSON/HTTPS"
 * stay whole. The migration and every later write of such a text go through this one function.
 */
fun technologyNames(text: String?): List<String> =
    text.orEmpty().split(',').map { it.trim() }.filter { it.isNotEmpty() }.distinctBy { nameKey(it) }
