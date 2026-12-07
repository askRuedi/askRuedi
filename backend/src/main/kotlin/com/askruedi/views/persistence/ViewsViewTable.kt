package com.askruedi.views.persistence

import com.askruedi.core.workspace.WorkspaceTable
import com.askruedi.model.persistence.ModelElementTable
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table

/** One row per view. The contents are in [ViewsViewElementTable] and [ViewsViewRelationshipTable]. */
internal object ViewsViewTable : Table("views_view") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36).references(WorkspaceTable.id, onDelete = ReferenceOption.CASCADE)
    val kind = varchar("kind", 32)

    /** The software system or container the view is about; empty for a system landscape. */
    val scopeId = varchar("scope_id", 36).references(ModelElementTable.id, onDelete = ReferenceOption.CASCADE).nullable()
    val name = varchar("name", 255)

    /** The name in normalised form: what is unique within the workspace, searched and sorted. */
    val nameKey = varchar("name_key", 255)
    val description = text("description").nullable()
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
