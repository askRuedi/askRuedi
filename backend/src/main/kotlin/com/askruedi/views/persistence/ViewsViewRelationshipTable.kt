package com.askruedi.views.persistence

import com.askruedi.model.persistence.ModelRelationshipTable
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table

/** The sides of a card that the line of one relationship attaches to on one view, once set by hand. */
internal object ViewsViewRelationshipTable : Table("views_view_relationship") {
    val viewId = varchar("view_id", 36).references(ViewsViewTable.id, onDelete = ReferenceOption.CASCADE)
    val relationshipId = varchar("relationship_id", 36).references(ModelRelationshipTable.id, onDelete = ReferenceOption.CASCADE)

    /** A [com.askruedi.views.domain.Side] by its wire value; empty means automatic. */
    val sourceSide = varchar("source_side", 6).nullable()
    val targetSide = varchar("target_side", 6).nullable()
    override val primaryKey = PrimaryKey(viewId, relationshipId)
}
