package com.askruedi.model.mcp

import com.askruedi.core.mcp.GuideSection
import com.askruedi.model.domain.ContainerType
import com.askruedi.model.domain.ElementService
import com.askruedi.core.workspace.BaseColour
import com.askruedi.model.domain.GroupService
import com.askruedi.model.domain.INSTANCES_PATTERN
import com.askruedi.model.domain.needsParent
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.RelationshipService
import com.askruedi.model.domain.canBeExternal
import com.askruedi.model.domain.expectsTechnology
import com.askruedi.model.domain.mayConnect
import com.askruedi.model.domain.parentKindsOf
import jakarta.inject.Singleton

/** The Model module's part of `modeling_guide`. Its lists come from the constants the code enforces. */
@Singleton
internal class ModelGuide : GuideSection {
    override val order = 20
    override val title = "The model (C4)"

    override fun text(): String {
        val kinds = Kind.entries
        val parents = kinds.joinToString("\n") { kind ->
            val allowed = parentKindsOf(kind)
            "- ${kind.wire}: " + when {
                allowed.isEmpty() -> "top-level, no parent"
                kind.needsParent() -> "parent is a ${allowed.joinToString(" or ") { it.wire }} (required)"
                else -> "parent is a ${allowed.joinToString(" or ") { it.wire }}, or none: then `environment` is required"
            }
        }
        val pairs = kinds.joinToString("\n") { source ->
            "- ${source.wire} -> ${kinds.filter { mayConnect(source, it) }.joinToString(", ") { it.wire }}"
        }
        return """
A model holds the elements of a workspace and the relationships between them, following the C4 model (c4model.com).

Kinds: ${kinds.joinToString(", ") { it.wire }}. The list is closed.
- person: a human user of the software: an actor, role, persona or named individual.
- software_system: the highest level of abstraction; something that delivers value to its users, owned by one team.
  NOT software systems: product domains, bounded contexts, business capabilities, teams, tribes or squads.
- container: an application or a data store inside a software system; something that has to be running for the system to work:
  a web application, a mobile app, an API, a serverless function, a database, a file store. Not Docker! A container here is a
  runtime boundary, not a container image.
- component: a grouping of related functionality behind a well-defined interface, inside a container. Components are not
  deployed on their own; the container is.

Where each kind sits:
$parents

Technology: every element and every relationship has a list of technologies, in an order that matters: a diagram shows the
first few. They are entries of the workspace's technology catalogue, given as `technologies` (their ids) or, shorter, as
`technology`: their names with commas between ("Kotlin, Quarkus", "PostgreSQL 16"). C4 expects one on every
${kinds.filter { it.expectsTechnology() }.joinToString(" and ") { it.wire }}.

Container type: a container may say what it is: ${ContainerType.entries.joinToString(", ") { it.wire }}. Leave it out when none fits.
Use ai_agent for a container that decides its own steps (it plans, calls tools, loops until done) and ai_function for one that
makes a single model call with a fixed purpose (classify, summarise, extract). It applies to containers only.

External: ${kinds.filter { it.canBeExternal() }.joinToString(" and ") { it.wire }} say whether they are external: true or false, false when left out. What is inside a software system follows it.
- false (internal; the outline shows [internal]): inside the organisation the workspace describes (its staff, the systems it owns).
- true (external; the outline shows [external]): outside it (customers, partners, third-party and cloud services).

Deployment: where the software runs, one deployment environment at a time (Production, Staging, a developer's laptop).
- deployment_node: where an instance of a software system or container runs: a server, a virtual machine, a Kubernetes
  cluster, a Docker container, an app or database server. Deployment nodes nest. `instances` says how many there are: a
  number or a range such as 4, 0..1 or 1..N (pattern $INSTANCES_PATTERN); it defaults to 1.
- infrastructure_node: what the deployment needs besides the software itself: a load balancer, a firewall, a DNS service.
- software_system_instance, container_instance: a software system or container running on a deployment node. Give
  `instanceOf`, the id of that software system or container. An instance has no name or description of its own; it goes by
  the name of what it is an instance of. A deployment node holds one instance of a given thing; for more copies raise the
  node's `instances`.
Create the environment first (`environment_create`), then its deployment nodes top-down with `element_create`: the outermost
with `environment`, everything else with `parent`. Relationships between two container instances are not modelled: they
follow from the relationships between the containers. Model what is specific to the deployment, such as a load balancer
that forwards to a container instance.

Groups: a named set of elements that share a parent, such as the people and systems of one organisation ("Big Bank") or the
containers of one layer. A group is not an element: it has no relationships and is not a level of the model. A group without
a parent holds people and software systems; a group whose parent is a ${GroupService.PARENT_KINDS.joinToString(" or ") { it.wire }} holds that element's children.
Create it with `group_create`, then set `group` on its members. Do not model bounded contexts or teams as software systems;
a group is the place for them. A group can have a `colour` (${BaseColour.NAMES}): the elements in it, and what
is inside them, are then drawn in shades of it instead of the workspace's colour, unless a group further in has a colour of its own.
External elements stay grey.

Relationships: one element uses, calls or sends to another. A relationship is unidirectional: it has a source and a target.
For traffic in both directions create two. The description is the label on the line and reads in the direction of the arrow.
The technology says how they talk ("JSON/HTTPS"); C4 expects it between containers.
What may point at what:
$pairs

Rules Ruedi enforces, each as an error:
1. kind is one of the kinds above and cannot change after creation.
2. The parent is of the kind listed above. An update with another parent moves the element.
3. name is required, at most ${ElementService.MAX_NAME} characters, and unique among the elements of its kind with the same parent. "CRM" and "crm" are the same name.
4. external is true or false, on people and software systems only. A field that does not apply to the kind is refused.
5. description is at most ${ElementService.MAX_DESCRIPTION} characters on an element and ${RelationshipService.MAX_DESCRIPTION} on a relationship.
6. A relationship connects two different elements of the workspace, and never an element with one it sits inside: a container has no relationship with its own software system or its own components.
7. Two relationships with the same source and target must differ in their description (code relationship_exists).
8. A move is refused if it would put an element inside one that it, or something inside it, has a relationship with.
9. Deleting an element deletes everything inside it, its groups and every relationship that touches any of that. The delete tool says what went.
10. An element's group is one of its parent's groups (of the workspace's own groups for a person or software system). A move takes the element out of its group.
11. A group's name is unique among the groups with the same parent, and its parent cannot change. Deleting a group leaves its members in the model, ungrouped.
12. A deployment element belongs to one deployment environment and never leaves it. Both ends of a relationship between deployment elements are in the same environment. The names of deployment nodes at the top of an environment are unique within it.
13. `instanceOf` names a software system (for a software_system_instance) or a container (for a container_instance) and cannot change. A name or description on an instance is refused.
14. Deleting a software system or container deletes its instances. Deleting a deployment environment deletes everything in it.

Guidance, not enforced: C4 asks for a short description on every element and every relationship, and a technology on every
container and component. Always write them. Model at the level you know: a relationship from a person to a container says more
than one to its software system.
`model_health` lists where a workspace falls short of this, where a view does not show what fits it, where a deprecated or
retired technology is still assigned, and where a technology's name is another one's alias. Its warnings and
suggestions are advice: an element left off a view on purpose is fine.

Workflow: `model_outline` to see the model (or `element_list` and `relationship_list` for a part of a large one), then
`element_create` top-down (software system, then its containers with `parent`, then their components), `relationship_create`
between ids, `element_update` and `relationship_update` (pass the version you read), `element_delete`, `relationship_delete`.
Groups: `group_create`, `group_update`, `group_delete`. Deployment: `environment_create`, `environment_update`, `environment_delete`,
and `element_create` with the deployment kinds.
        """.trim()
    }
}
