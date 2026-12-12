package com.askruedi.views.persistence

import com.askruedi.model.persistence.ModelRelationshipTable
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table

/** Where the line of one relationship attaches to its cards on one view and how it runs, once set by hand. */
internal object ViewsViewRelationshipTable : Table("views_view_relationship") {
    val viewId = varchar("view_id", 36).references(ViewsViewTable.id, onDelete = ReferenceOption.CASCADE)
    val relationshipId = varchar("relationship_id", 36).references(ModelRelationshipTable.id, onDelete = ReferenceOption.CASCADE)

    /** A [com.askruedi.views.domain.Side] by its wire value; empty means automatic. */
    val sourceSide = varchar("source_side", 6).nullable()
    val targetSide = varchar("target_side", 6).nullable()

    /** How far along the side the line attaches, in percent; empty with a side means its middle. */
    val sourceAt = integer("source_at").nullable()
    val targetAt = integer("target_at").nullable()

    /** A [com.askruedi.views.domain.Routing] by its wire value; empty means the default. */
    val routing = varchar("routing", 16).nullable()
    override val primaryKey = PrimaryKey(viewId, relationshipId)
}
