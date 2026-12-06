package com.askruedi.model.domain

import kotlinx.serialization.Serializable

/** One element uses, calls or sends to another. It has a direction: from source to target. */
@Serializable
data class Relationship(
    val id: String,
    /** Key of the workspace this relationship belongs to. */
    val workspace: String,
    /** Id of the element the relationship starts at. */
    val source: String,
    /** Id of the element it points at. */
    val target: String,
    /** The label on the line: what the source does with the target. */
    val description: String?,
    /** How they talk, for example a protocol. */
    val technology: String?,
    val createdAt: String,
    val updatedAt: String,
    val version: Int,
)

data class NewRelationship(val source: String, val target: String, val description: String? = null, val technology: String? = null)

/** A change to a relationship. A null field is left as it is; an empty description or technology clears it. */
data class RelationshipChange(
    val version: Int,
    val source: String? = null,
    val target: String? = null,
    val description: String? = null,
    val technology: String? = null,
)

/** Which relationships a list should contain. [element] matches either end. */
data class RelationshipFilter(
    val source: String? = null,
    val target: String? = null,
    val element: String? = null,
    val q: String? = null,
    val ids: List<String>? = null,
)
