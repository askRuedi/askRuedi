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
    /** The base colour of its model elements, unless a group has its own. */
    val colour: BaseColour,
    /** ISO-8601, UTC. */
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

/** [colour] is the wire value of a [BaseColour]; without one the workspace is green. */
data class NewWorkspace(val name: String, val key: String? = null, val description: String? = null, val colour: String? = null)

/** A change to a workspace. A null field is left as it is; an empty description clears it. */
data class WorkspaceChange(val version: Int, val name: String? = null, val description: String? = null, val colour: String? = null)
