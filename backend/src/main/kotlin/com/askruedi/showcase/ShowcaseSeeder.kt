package com.askruedi.showcase

import com.askruedi.core.db.Db
import com.askruedi.core.workspace.NewWorkspace
import com.askruedi.core.workspace.Workspace
import com.askruedi.core.workspace.WorkspaceService
import com.askruedi.model.domain.ElementService
import com.askruedi.model.domain.EnvironmentService
import com.askruedi.model.domain.GroupService
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.NewElement
import com.askruedi.model.domain.NewEnvironment
import com.askruedi.model.domain.NewGroup
import com.askruedi.model.domain.NewRelationship
import com.askruedi.model.domain.RelationshipService
import com.askruedi.technology.domain.TechnologyFields
import com.askruedi.technology.domain.TechnologyService
import com.askruedi.views.domain.LineLayout
import com.askruedi.views.domain.NewView
import com.askruedi.views.domain.Placement
import com.askruedi.views.domain.ViewService
import jakarta.enterprise.context.ApplicationScoped

/**
 * Makes a [Showcase] workspace (Acme Corp by default) through the same services REST and MCP use, so
 * every rule holds for it. It all happens in one transaction: if any step is refused, nothing is left
 * behind. A workspace with the showcase's key that already exists makes it fail before anything is made.
 */
@ApplicationScoped
class ShowcaseSeeder(
    private val db: Db,
    private val workspaces: WorkspaceService,
    private val elements: ElementService,
    private val relationships: RelationshipService,
    private val groups: GroupService,
    private val environments: EnvironmentService,
    private val views: ViewService,
    private val technologies: TechnologyService,
) {

    internal fun create(showcase: Showcase = AcmeCorp): Workspace = db.tx {
        val workspace = workspaces.create(NewWorkspace(showcase.name, showcase.key, showcase.description))
        Build(workspace.key, showcase).run()
        workspace
    }

    /** One run of the showcase: it remembers the ids of what it made by name. */
    private inner class Build(private val ws: String, private val s: Showcase) {
        /** Element ids by name. Names are unique across the showcase. */
        private val ids = mutableMapOf<String, String>()

        /** Ids of the container instances by the name of their container. */
        private val instances = mutableMapOf<String, String>()

        /** Relationship ids by the names of source and target. */
        private val lines = mutableMapOf<Pair<String, String>, String>()

        /** Group ids by owner ("" for the workspace) and name. */
        private val groupIds = mutableMapOf<Pair<String, String>, String>()

        fun run() {
            // The catalogue first: the technology texts of the model then name its entries.
            s.starters.forEach { technologies.addStarter(ws, it) }
            for (t in s.technologies) {
                technologies.create(ws, TechnologyFields(t.name, t.description, t.category.wire, icon = t.icon))
            }
            val catalogue = technologies.all(ws).associateBy { it.name }
            for (o in s.opinions) {
                val technology = catalogue.getValue(o.technology)
                val opinion = TechnologyFields(lifecycle = o.lifecycle.wire, radar = o.radar.wire, radarRationale = o.rationale)
                technologies.update(ws, technology.id, technology.version, opinion)
            }
            s.groups.forEach { group(owner = null, it) }
            for (p in s.people) {
                element(p.name, NewElement(Kind.PERSON, p.name, p.description, external = p.external, group = groupOf(null, p.group)))
            }
            for (x in s.softwareSystems) {
                element(x.name, NewElement(Kind.SOFTWARE_SYSTEM, x.name, x.description, external = x.external, group = groupOf(null, x.group)))
            }
            s.parts.forEach(::parts)
            s.relationships.forEach { relationship(it, ids.getValue(it.target)) }
            s.environments.forEach(::environment)
            for (v in s.views) {
                val view = views.create(ws, NewView(v.kind, v.scope?.let { ids.getValue(it) }, v.name, v.description))
                if (v.layout.isNotEmpty()) {
                    views.place(ws, view.id, v.layout.map { (name, at) -> Placement(ids.getValue(name), at.first, at.second) })
                }
                for (side in v.sides) {
                    views.attach(
                        ws, view.id, lines.getValue(side.source to side.target),
                        LineLayout(sourceSide = side.sourceSide, targetSide = side.targetSide),
                    )
                }
            }
            s.later.forEach(::parts)
            s.laterRelationships.forEach { relationship(it, ids.getValue(it.target)) }
        }

        private fun group(owner: String?, name: String) {
            groupIds[(owner ?: "") to name] = groups.create(ws, NewGroup(name, owner?.let { ids.getValue(it) })).id
        }

        private fun groupOf(owner: String?, name: String?): String? = name?.let { groupIds.getValue((owner ?: "") to it) }

        private fun element(name: String, new: NewElement): String = elements.create(ws, new).id.also { ids[name] = it }

        private fun parts(p: Parts) = when (p) {
            is Containers -> containers(p)
            is Components -> components(p)
        }

        private fun containers(of: Containers) {
            of.groups.forEach { group(of.of, it) }
            of.containers.forEach { container(of.of, it) }
        }

        private fun container(system: String, c: Container) {
            element(
                c.name,
                NewElement(
                    Kind.CONTAINER, c.name, c.description, technology = c.technology, parent = ids.getValue(system),
                    group = groupOf(system, c.group), containerType = c.type.wire,
                ),
            )
        }

        private fun components(of: Components) {
            of.groups.forEach { group(of.of, it) }
            for (c in of.components) {
                element(
                    c.name,
                    NewElement(Kind.COMPONENT, c.name, c.description, technology = c.technology, parent = ids.getValue(of.of), group = groupOf(of.of, c.group)),
                )
            }
        }

        private fun relationship(r: Relationship, target: String) {
            lines[r.source to r.target] = relationships.create(ws, NewRelationship(ids.getValue(r.source), target, r.description, r.technology)).id
        }

        private fun environment(e: Environment) {
            val id = environments.create(ws, NewEnvironment(e.name, e.description)).id
            e.nodes.forEach { node(it, parent = null, environment = id) }
            e.relationships.forEach { relationship(it, instances.getValue(it.target)) }
        }

        private fun node(n: DeploymentNode, parent: String?, environment: String) {
            val id = element(
                n.name,
                NewElement(
                    Kind.DEPLOYMENT_NODE, n.name, n.description, technology = n.technology, parent = parent,
                    environment = environment.takeIf { parent == null }, instances = n.instances,
                ),
            )
            for (i in n.infrastructure) {
                element(i.name, NewElement(Kind.INFRASTRUCTURE_NODE, i.name, i.description, technology = i.technology, parent = id))
            }
            n.nodes.forEach { node(it, parent = id, environment = environment) }
            for (container in n.containerInstances) {
                instances[container] = elements.create(ws, NewElement(Kind.CONTAINER_INSTANCE, null, parent = id, instanceOf = ids.getValue(container))).id
            }
        }
    }
}
