package com.askruedi.showcase

import com.askruedi.model.domain.ContainerType
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Radar
import com.askruedi.views.domain.Side
import com.askruedi.views.domain.ViewKind

/**
 * One showcase workspace, written down as tables. Elements and groups are named; the [ShowcaseSeeder]
 * turns the names into ids as it makes them, so names must be unique within a showcase.
 */
internal interface Showcase {
    val key: String
    val name: String
    val description: String

    /** Groups of the workspace, for people and software systems. */
    val groups: List<String>
    val people: List<Person>
    val softwareSystems: List<SoftwareSystem>

    /**
     * The technology catalogue, made before any element: [starters] by key, then the showcase's own
     * [technologies], then its [opinions] of them. Every technology text of the model names entries of it.
     */
    val starters: List<String>
    val technologies: List<Technology>
    val opinions: List<Opinion>

    /** Containers and components, made in this order: a container must come before its components. */
    val parts: List<Parts>
    val relationships: List<Relationship>
    val environments: List<Environment>
    val views: List<View>

    /** Containers added after the views are made, so that a view shows the notice that something fits it and is not on it. */
    val later: List<Containers> get() = emptyList()
    val laterRelationships: List<Relationship> get() = emptyList()

    companion object {
        val all: List<Showcase> = listOf(AcmeCorp, AskRuedi)
    }
}

internal data class Technology(val name: String, val category: Category, val icon: String?, val description: String)

internal data class Opinion(val technology: String, val lifecycle: Lifecycle, val radar: Radar, val rationale: String? = null)

internal data class Person(val name: String, val external: Boolean, val group: String?, val description: String)

internal data class SoftwareSystem(val name: String, val external: Boolean, val group: String?, val description: String)

internal data class Container(val name: String, val type: ContainerType, val technology: String, val group: String?, val description: String)

internal data class Component(val name: String, val technology: String, val group: String?, val description: String)

internal sealed interface Parts

/** The containers of the software system [of], and the groups they are in. */
internal data class Containers(val of: String, val groups: List<String>, val containers: List<Container>) : Parts

/** The components of the container [of], and the groups they are in. */
internal data class Components(val of: String, val groups: List<String>, val components: List<Component>) : Parts

/** Between two elements, by name. In a deployment the target may be the instance of a container, by that container's name. */
internal data class Relationship(val source: String, val target: String, val description: String, val technology: String?)

internal data class Environment(
    val name: String,
    val description: String,
    val nodes: List<DeploymentNode>,
    val relationships: List<Relationship>,
)

/** [instances] is how many there are; null means one. [containerInstances] name the containers that run on it. */
internal data class DeploymentNode(
    val name: String,
    val technology: String,
    val instances: String?,
    val description: String,
    val infrastructure: List<InfrastructureNode> = emptyList(),
    val nodes: List<DeploymentNode> = emptyList(),
    val containerInstances: List<String> = emptyList(),
)

internal data class InfrastructureNode(val name: String, val technology: String, val description: String)

/**
 * [scope] is the name of the software system or container the view is about; none for a landscape.
 * [layout] places cards by element name, where the arranger's own layout does not read well; a card not
 * yet on the view, such as one that does not touch its scope, is added. [sides] pins where lines attach.
 */
internal data class View(
    val name: String,
    val kind: ViewKind,
    val scope: String?,
    val description: String,
    val layout: Map<String, Pair<Int, Int>> = emptyMap(),
    val sides: List<Sides> = emptyList(),
)

/** The sides of the cards the line from [source] to [target] attaches to, by element name; null is automatic. */
internal data class Sides(val source: String, val target: String, val sourceSide: Side?, val targetSide: Side?)
