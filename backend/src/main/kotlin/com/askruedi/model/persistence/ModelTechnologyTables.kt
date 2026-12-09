package com.askruedi.model.persistence

import org.jetbrains.exposed.v1.core.Table

/** Which technologies one owner has, in the order of [ordinal]. Elements and relationships each have such a table. */
internal class TechnologyLinks(name: String, owner: String) : Table(name) {
    val ownerId = varchar(owner, 36)
    val technologyId = varchar("technology_id", 36)
    val ordinal = integer("ordinal")
    override val primaryKey = PrimaryKey(ownerId, technologyId)
}

internal val ModelElementTechnologyTable = TechnologyLinks("model_element_technology", "element_id")
internal val ModelRelationshipTechnologyTable = TechnologyLinks("model_relationship_technology", "relationship_id")
