package com.askruedi.model.domain

import kotlinx.serialization.Serializable

/**
 * A named set of elements that share a parent, such as the people and systems of one
 * organisation. It is not an element: it has no relationships and nothing sits "inside" it
 * in the C4 sense. An element says which group it is in.
 */
@Serializable
data class Group(
    val id: String,
    /** Key of the workspace this group belongs to. */
    val workspace: String,
    /** Id of the software system or container whose children it holds; null for people and software systems. */
    val parent: String?,
    val name: String,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

data class NewGroup(val name: String, val parent: String? = null)

/** A change to a group. A null name is left as it is. A parent, when given, must be the one it has. */
data class GroupChange(val version: Int, val name: String? = null, val parent: String? = null)
