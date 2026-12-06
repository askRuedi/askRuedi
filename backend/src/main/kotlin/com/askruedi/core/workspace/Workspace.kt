package com.askruedi.core.workspace

import kotlinx.serialization.Serializable

/** The topmost object. Every other domain object belongs to exactly one workspace. */
@Serializable
data class Workspace(
    val id: String,
    /** Short, permanent handle used in URLs and by agents. */
    val key: String,
    val name: String,
    val description: String?,
    /** ISO-8601, UTC. */
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

data class NewWorkspace(val name: String, val key: String? = null, val description: String? = null)

/** A change to a workspace. A null field is left as it is; an empty description clears it. */
data class WorkspaceChange(val version: Int, val name: String? = null, val description: String? = null)
