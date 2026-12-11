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
 * The generic pictures of the app's own icon set, by name. A technology's `icon` is one of these
 * names, a logo of the library (`devicon:angular`, see [IconLibrary]) or a picture uploaded to its
 * workspace (`upload:<id>`, see [TechnologyIcons]). It is always such a reference: no markup and
 * no address ever comes from a caller.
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
    /** A reference to its picture: `devicon:<key>` from the library, `upload:<id>` for an uploaded one, or a generic icon's name. */
    val icon: String?,
    /** The key of the starter it was added from, if it was. Kept through renames; never changed by a caller. */
    val starter: String? = null,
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

/** A software system an owner is, is inside, or (a relationship) has an end in. */
@Serializable
data class OwnerSystem(val id: String, val name: String)

/**
 * One element or relationship as the catalogue sees it: something that may have technologies,
 * and the ones it has. Every owner of the workspace is reported, also one without any.
 */
@Serializable
data class TechnologyOwner(
    val id: String,
    /** `element` or `relationship`. */
    val type: String,
    /** An element's kind (`container`, `person`, ...); `relationship` for a relationship. */
    val kind: String,
    /** An element's name; a relationship's two ends, "Shop API → Order Database". */
    val name: String,
    /** The names of what an element is inside, outermost first; a relationship's description. */
    val path: String?,
    /**
     * The software system an element is or is inside; for a relationship those of both ends, each
     * once. External systems count. A person is no system, and a deployment element is in none.
     */
    val systems: List<OwnerSystem>,
    /** Technology ids, in the owner's order. */
    val technologies: List<String>,
)

/**
 * What the modules that assign technologies tell the catalogue, and do for it: who has which.
 * Model implements it. Called inside the catalogue's transaction.
 */
interface TechnologyUsers {
    /** By technology id; a technology nobody has may be missing. */
    fun usage(workspaceId: String): Map<String, Usage>

    /**
     * Everything of the workspace that may have technologies, in a stable order. People and external
     * software systems are left out unless one has a technology.
     */
    fun owners(workspaceId: String): List<TechnologyOwner>

    /**
     * Gives every owner that has one of [sources] the [target] in its place: at the position of the
     * first of them, or where the owner already had the target if that is earlier. Each owner then
     * has the target once and none of the sources.
     */
    fun replace(workspaceId: String, sources: Set<String>, target: String)
}

/** A field in which a technology to be merged says something else than the one that stays. */
@Serializable
data class MergeConflict(val field: String, val target: String?, val sources: List<MergeValue>)

@Serializable
data class MergeValue(val id: String, val name: String, val value: String)

/** What merging [sources] into [target] changes; with [merged] true, what it changed. */
@Serializable
data class TechnologyMerge(
    /** The technology that stays: as it is in a preview, as it has become after the merge. */
    val target: Technology,
    /** The technologies that go, as they were. */
    val sources: List<Technology>,
    /** Assignments of a source: each owner counted once per source it has. */
    val sourceAssignments: Int,
    /** Elements and relationships that have at least one source, each once. */
    val affectedOwners: Int,
    /** Source assignments that do not become a new assignment of the target, because the owner then has it already. */
    val duplicatesRemoved: Int,
    /** Elements and relationships that have the target after the merge. */
    val targetAssignments: Int,
    /** Target metadata is kept unless the merge is given other values for these fields. */
    val conflicts: List<MergeConflict>,
    val merged: Boolean,
)

/**
 * The names in a text that lists technologies as it was written before the catalogue: split at
 * every comma and nowhere else, trimmed, without the empty ones, each once (the first spelling
 * wins, compared without regard to case), in the order written. "PostgreSQL 16" and "JSON/HTTPS"
 * stay whole. The migration and every later write of such a text go through this one function.
 */
fun technologyNames(text: String?): List<String> =
    text.orEmpty().split(',').map { it.trim() }.filter { it.isNotEmpty() }.distinctBy { nameKey(it) }
