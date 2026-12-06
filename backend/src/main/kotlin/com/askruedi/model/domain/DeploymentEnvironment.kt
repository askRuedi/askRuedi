package com.askruedi.model.domain

import kotlinx.serialization.Serializable

/** Where software runs: production, staging, a developer's laptop. Deployment elements belong to exactly one. */
@Serializable
data class DeploymentEnvironment(
    val id: String,
    /** Key of the workspace this environment belongs to. */
    val workspace: String,
    val name: String,
    val description: String?,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

data class NewEnvironment(val name: String, val description: String? = null)

/** A change to an environment. A null field is left as it is; an empty description clears it. */
data class EnvironmentChange(val version: Int, val name: String? = null, val description: String? = null)
