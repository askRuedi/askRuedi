package com.askruedi.model.persistence

import com.askruedi.core.workspace.WorkspaceTable
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table

/** One table for every element kind, so relationships and views can later point at "any element". */
internal object ModelElementTable : Table("model_element") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36).references(WorkspaceTable.id, onDelete = ReferenceOption.CASCADE)
    val kind = varchar("kind", 32)
    val name = varchar("name", 255)
    val nameKey = varchar("name_key", 255)
    val description = text("description").nullable()
    val location = varchar("location", 16)
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
