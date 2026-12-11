package com.askruedi.technology.persistence

import org.jetbrains.exposed.v1.core.Table

internal object TechnologyTable : Table("technology_technology") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36)
    val name = varchar("name", 255)
    val nameKey = varchar("name_key", 255)
    val description = text("description").nullable()
    val category = varchar("category", 32).nullable()
    val lifecycle = varchar("lifecycle", 16)
    val radar = varchar("radar", 16)
    val icon = varchar("icon", 64).nullable()

    /** The key of the starter it was made from, if it was. */
    val starter = varchar("starter", 64).nullable()
    val website = text("website").nullable()

    /** JSON arrays of text. */
    val aliases = text("aliases")
    val tags = text("tags")
    val notes = text("notes").nullable()
    val radarRationale = text("radar_rationale").nullable()
    val reviewDate = varchar("review_date", 10).nullable()
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
    val version = integer("version")
    override val primaryKey = PrimaryKey(id)
}

/** An uploaded icon: the record of a file in the storage. Which technology shows it is the technology's to say. */
internal object TechnologyIconTable : Table("technology_icon") {
    val id = varchar("id", 36)
    val workspaceId = varchar("workspace_id", 36)
    val storageKey = varchar("storage_key", 255)
    val mediaType = varchar("media_type", 64)
    val size = long("size")
    val width = integer("width")
    val height = integer("height")
    val createdAt = long("created_at")
    override val primaryKey = PrimaryKey(id)
}
