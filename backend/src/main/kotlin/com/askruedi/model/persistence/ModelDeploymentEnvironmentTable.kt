package com.askruedi.model.persistence

import org.jetbrains.exposed.v1.core.Table

internal object ModelDeploymentEnvironmentTable : Table("model_deployment_environment") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36)
    val name = varchar("name", 255)
    val nameKey = varchar("name_key", 255)
    val description = text("description").nullable()
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}
