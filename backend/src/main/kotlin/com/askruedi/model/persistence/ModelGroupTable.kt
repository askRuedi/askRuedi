package com.askruedi.model.persistence

import org.jetbrains.exposed.v1.core.Table

internal object ModelGroupTable : Table("model_group") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36)

    /** The software system or container whose children the group holds; null for people and software systems. */
    val parentId = varchar("parent_id", 36).nullable()

    /** What the name is unique within: the parent's id, or the workspace's id. */
    val scopeId = varchar("scope_id", 36)
    val name = varchar("name", 255)
    val nameKey = varchar("name_key", 255)

    /** The wire value of a BaseColour, or null. */
    val colour = varchar("colour", 16).nullable()
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
