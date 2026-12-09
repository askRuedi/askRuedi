package com.askruedi.model.domain

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema

/** The C4 abstractions Ruedi knows. The list is closed: there is no "custom" kind. */
@Serializable
@Schema(
    enumeration = [
        "person", "software_system", "container", "component",
        "deployment_node", "infrastructure_node", "software_system_instance", "container_instance",
    ],
)
enum class Kind(val wire: String, val label: String) {
    @SerialName("person") PERSON("person", "person"),
    @SerialName("software_system") SOFTWARE_SYSTEM("software_system", "software system"),
    @SerialName("container") CONTAINER("container", "container"),
    @SerialName("component") COMPONENT("component", "component"),
    @SerialName("deployment_node") DEPLOYMENT_NODE("deployment_node", "deployment node"),
    @SerialName("infrastructure_node") INFRASTRUCTURE_NODE("infrastructure_node", "infrastructure node"),
    @SerialName("software_system_instance") SOFTWARE_SYSTEM_INSTANCE("software_system_instance", "software system instance"),
    @SerialName("container_instance") CONTAINER_INSTANCE("container_instance", "container instance");

    companion object {
        fun parse(value: String): Kind? = entries.firstOrNull { it.wire == value }
    }
}

/** One element of any kind. Fields that do not apply to its kind are null. */
@Serializable
data class Element(
    val id: String,
    /** Key of the workspace this element belongs to. */
    val workspace: String,
    val kind: Kind,
    /** An instance has no name of its own: this is the name of what it is an instance of. */
    val name: String,
    val description: String?,
    /** Ids of its technologies in the workspace's catalogue, in the order given; the first ones show on a diagram. */
    val technologies: List<String>,
    /** The names of [technologies] with commas between them. Read-only: it follows the catalogue. */
    val technology: String?,
    /** Containers: what it is, when it is one of the usual things (a database, an AI agent ...). */
    val containerType: ContainerType?,
    /** People and software systems. */
    /** People and software systems: outside the organisation the workspace describes, such as a customer or a partner. */
    val external: Boolean?,
    /** Id of the element this one sits inside. */
    val parent: String?,
    /** Id of the group it is in: one of the groups of its parent, or of the workspace for a top-level element. */
    val group: String?,
    /** Deployment elements: id of the deployment environment they belong to. */
    val environment: String?,
    /** Deployment nodes: how many there are, a number or a range such as 1..N. */
    val instances: String?,
    /** Instances: id of the software system or container this is an instance of. */
    val instanceOf: String?,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

data class NewElement(
    val kind: Kind,
    val name: String?,
    val description: String? = null,
    val external: Boolean? = null,
    val technology: String? = null,
    val parent: String? = null,
    val group: String? = null,
    val environment: String? = null,
    val instances: String? = null,
    val instanceOf: String? = null,
    /** The wire value of a [ContainerType]; the service refuses any other. */
    val containerType: String? = null,
    /** Ids of technologies of the workspace, each once. [technology] is the older way: their names with commas between. */
    val technologies: List<String>? = null,
)

/**
 * A change to an element. A null field is left as it is; an empty description, technology or
 * group clears it. [technology] names technologies with commas between; [technologies] lists their ids. A parent other than the current one moves the element, and the group stays
 * behind unless one of the new parent is given. An empty parent moves a deployment node to the
 * top of its environment; empty instances set it back to one. [environment] and [instanceOf]
 * cannot change: when given they must be the stored ones.
 */
data class ElementChange(
    val version: Int,
    val name: String? = null,
    val description: String? = null,
    val external: Boolean? = null,
    val technology: String? = null,
    val parent: String? = null,
    val group: String? = null,
    val instances: String? = null,
    val environment: String? = null,
    val instanceOf: String? = null,
    /** The wire value of a [ContainerType]; empty clears it. */
    val containerType: String? = null,
    /** The whole list in its new order; empty clears it. */
    val technologies: List<String>? = null,
)

/** Which elements a list should contain. A null field does not narrow it. */
data class ElementFilter(
    val kind: Kind? = null,
    val q: String? = null,
    val ids: List<String>? = null,
    val external: Boolean? = null,
    val parent: String? = null,
    val group: String? = null,
    val environment: String? = null,
    val instanceOf: String? = null,
)

/** What a delete removed: the thing itself and, by kind, everything that went with it. */
@Serializable
data class Deletion(val deleted: String, val also: Map<String, Int> = emptyMap())
