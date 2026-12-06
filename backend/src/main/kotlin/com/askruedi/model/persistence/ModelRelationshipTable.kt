package com.askruedi.model.persistence

import org.jetbrains.exposed.v1.core.Table

internal object ModelRelationshipTable : Table("model_relationship") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36)
    val sourceId = varchar("source_id", 36)
    val targetId = varchar("target_id", 36)
    val description = text("description").nullable()

    /** The description in normalised form, for searching and sorting. Empty when there is none. */
    val descriptionKey = text("description_key")

    /** SHA-256 of [descriptionKey]: two relationships between the same pair must differ in it. */
    val descriptionHash = varchar("description_hash", 64)
    val technology = varchar("technology", 255).nullable()
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
