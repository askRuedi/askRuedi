package com.askruedi.model.domain

import com.askruedi.core.db.Db
import jakarta.enterprise.context.ApplicationScoped
import kotlinx.serialization.Serializable

/** Everything in the model of one workspace. */
@Serializable
data class Model(
    val elements: List<Element>,
    val relationships: List<Relationship>,
    val groups: List<Group>,
    val deploymentEnvironments: List<DeploymentEnvironment>,
)

/** Reads a whole model at once, as the app and an agent's outline need it. */
@ApplicationScoped
class ModelService(
    private val db: Db,
    private val elements: ElementService,
    private val relationships: RelationshipService,
    private val groups: GroupService,
    private val environments: EnvironmentService,
) {

    fun read(workspace: String): Model = db.tx {
        Model(elements.all(workspace), relationships.all(workspace), groups.all(workspace), environments.all(workspace))
    }
}
