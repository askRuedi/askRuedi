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
import com.askruedi.views.domain.NewView
import com.askruedi.views.domain.ViewService
import jakarta.enterprise.context.ApplicationScoped

/**
 * Makes the Acme Corp workspace of [AcmeCorp] through the same services REST and MCP use, so every
 * rule holds for it. It all happens in one transaction: if any step is refused, nothing is left
 * behind. A workspace with the key `acme` that already exists makes it fail before anything is made.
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

    fun create(): Workspace = db.tx {
        val workspace = workspaces.create(NewWorkspace(AcmeCorp.NAME, AcmeCorp.KEY, AcmeCorp.DESCRIPTION))
        Build(workspace.key).run()
        workspace
    }

    /** One run of the showcase: it remembers the ids of what it made by name. */
    private inner class Build(private val ws: String) {
        /** Element ids by name. Names are unique across the showcase. */
        private val ids = mutableMapOf<String, String>()

        /** Ids of the container instances by the name of their container. */
        private val instances = mutableMapOf<String, String>()

        /** Group ids by owner ("" for the workspace) and name. */
        private val groupIds = mutableMapOf<Pair<String, String>, String>()

        fun run() {
            // The catalogue first: the technology texts of the model then name its entries.
            AcmeCorp.starters.forEach { technologies.addStarter(ws, it) }
            for (t in AcmeCorp.technologies) {
                technologies.create(ws, TechnologyFields(t.name, t.description, t.category.wire, icon = t.icon))
            }
            val catalogue = technologies.all(ws).associateBy { it.name }
            for (o in AcmeCorp.opinions) {
                val technology = catalogue.getValue(o.technology)
                val opinion = TechnologyFields(lifecycle = o.lifecycle.wire, radar = o.radar.wire, radarRationale = o.rationale)
                technologies.update(ws, technology.id, technology.version, opinion)
            }
            AcmeCorp.groups.forEach { group(owner = null, it) }
            for (p in AcmeCorp.people) {
                element(p.name, NewElement(Kind.PERSON, p.name, p.description, external = p.external, group = groupOf(null, p.group)))
            }
            for (s in AcmeCorp.softwareSystems) {
                element(s.name, NewElement(Kind.SOFTWARE_SYSTEM, s.name, s.description, external = s.external, group = groupOf(null, s.group)))
            }
            containers(AcmeCorp.onlineShop)
            components(AcmeCorp.orderService)
            containers(AcmeCorp.warehouseSystem)
            AcmeCorp.relationships.forEach { relationship(it, ids.getValue(it.target)) }
            environment(AcmeCorp.production)
            for (v in AcmeCorp.views) {
                views.create(ws, NewView(v.kind, v.scope?.let { ids.getValue(it) }, v.name, v.description))
            }
            container(AcmeCorp.onlineShop.of, AcmeCorp.auditLog)
            relationship(AcmeCorp.auditLogRelationship, ids.getValue(AcmeCorp.auditLogRelationship.target))
        }

        private fun group(owner: String?, name: String) {
            groupIds[(owner ?: "") to name] = groups.create(ws, NewGroup(name, owner?.let { ids.getValue(it) })).id
        }

        private fun groupOf(owner: String?, name: String?): String? = name?.let { groupIds.getValue((owner ?: "") to it) }

        private fun element(name: String, new: NewElement): String = elements.create(ws, new).id.also { ids[name] = it }

        private fun containers(of: AcmeCorp.Containers) {
            of.groups.forEach { group(of.of, it) }
            of.containers.forEach { container(of.of, it) }
        }

        private fun container(system: String, c: AcmeCorp.Container) {
            element(
                c.name,
                NewElement(
                    Kind.CONTAINER, c.name, c.description, technology = c.technology, parent = ids.getValue(system),
                    group = groupOf(system, c.group), containerType = c.type.wire,
                ),
            )
        }

        private fun components(of: AcmeCorp.Components) {
            of.groups.forEach { group(of.of, it) }
            for (c in of.components) {
                element(
                    c.name,
                    NewElement(Kind.COMPONENT, c.name, c.description, technology = c.technology, parent = ids.getValue(of.of), group = groupOf(of.of, c.group)),
                )
            }
        }

        private fun relationship(r: AcmeCorp.Relationship, target: String) {
            relationships.create(ws, NewRelationship(ids.getValue(r.source), target, r.description, r.technology))
        }

        private fun environment(e: AcmeCorp.Environment) {
            val id = environments.create(ws, NewEnvironment(e.name, e.description)).id
            e.nodes.forEach { node(it, parent = null, environment = id) }
            e.relationships.forEach { relationship(it, instances.getValue(it.target)) }
        }

        private fun node(n: AcmeCorp.DeploymentNode, parent: String?, environment: String) {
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
