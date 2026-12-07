package com.askruedi.views.persistence

import com.askruedi.model.persistence.ModelElementTable
import org.jetbrains.exposed.v1.core.ReferenceOption
import org.jetbrains.exposed.v1.core.Table

/**
 * An element on a view, and where its card is. A row whose [origin] is [Origin.REMOVED] records that the
 * element was taken off by hand: it has no position and is not on the view.
 */
internal object ViewsViewElementTable : Table("views_view_element") {
    val viewId = varchar("view_id", 36).references(ViewsViewTable.id, onDelete = ReferenceOption.CASCADE)
    val elementId = varchar("element_id", 36).references(ModelElementTable.id, onDelete = ReferenceOption.CASCADE)

    /** The top-left corner of the card, in whole pixels. */
    val x = integer("x").nullable()
    val y = integer("y").nullable()

    /** How the element came to be here: see [Origin]. Stored as its wire value. */
    val origin = varchar("origin", 8)
    override val primaryKey = PrimaryKey(viewId, elementId)
}

/** How an element got onto a view, or off it. */
internal enum class Origin(val wire: String) {
    /** By the rule that made the view. */
    RULE("rule"),

    /** By hand. */
    HAND("hand"),

    /** It was taken off by hand and is not offered again. */
    REMOVED("removed"),
}
