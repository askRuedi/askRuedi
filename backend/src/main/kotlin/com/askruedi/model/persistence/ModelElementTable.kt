package com.askruedi.model.persistence

import com.askruedi.core.workspace.WorkspaceTable
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table

/** One table for every element kind, so relationships and views can point at "any element". */
internal object ModelElementTable : Table("model_element") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36).references(WorkspaceTable.id, onDelete = ReferenceOption.CASCADE)
    val kind = varchar("kind", 32)
    val name = varchar("name", 255)
    val nameKey = varchar("name_key", 255)
    val description = text("description").nullable()
    val external = bool("external").nullable()
    val technology = varchar("technology", 255).nullable()

    /** Containers: what kind of container it is, if it is one of the usual ones. */
    val containerType = varchar("container_type", 32).nullable()

    val parentId = varchar("parent_id", 36).nullable()
    val groupId = varchar("group_id", 36).nullable()

    /** Deployment elements: the environment they belong to. */
    val environmentId = varchar("environment_id", 36).nullable()

    /** Instances: the software system or container they are an instance of. Their name_key holds the same id. */
    val instanceOfId = varchar("instance_of_id", 36).nullable()

    /** Deployment nodes: how many there are. */
    val instances = varchar("instances", 32).nullable()

    /** What the name is unique within: the parent's id, or the workspace's id for a top-level element. */
    val scopeId = varchar("scope_id", 36)
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
