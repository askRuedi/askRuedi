package com.askruedi.core.workspace

import org.jetbrains.exposed.v1.core.Table

object WorkspaceTable : Table("workspace") {
    val id = varchar("id", 36)
    val key = varchar("workspace_key", 64)
    val name = varchar("name", 255)
    val nameKey = varchar("name_key", 255)
    val description = text("description").nullable()

    /** The wire value of a BaseColour. */
    val colour = varchar("colour", 16)
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
