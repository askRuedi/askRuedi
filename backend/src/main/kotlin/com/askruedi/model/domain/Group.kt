package com.askruedi.model.domain

import com.askruedi.core.workspace.BaseColour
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
    /** The base colour of the elements in it; null for the workspace's. */
    val colour: BaseColour?,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

/** [colour] is the wire value of a [BaseColour]. */
data class NewGroup(val name: String, val parent: String? = null, val colour: String? = null)

/**
 * A change to a group. A null name or colour is left as it is; an empty colour clears it.
 * A parent, when given, must be the one it has.
 */
data class GroupChange(val version: Int, val name: String? = null, val parent: String? = null, val colour: String? = null)
