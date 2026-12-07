package com.askruedi.views.domain

import com.askruedi.model.domain.ElementDependents
import com.askruedi.views.persistence.ViewsViewTable
import jakarta.inject.Singleton
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.jdbc.select

/**
 * What a delete in the model takes from Views: the views scoped to any of the deleted elements.
 * The database deletes them, and takes the elements off every other view, by cascade; this only counts.
 */
@Singleton
internal class ViewDependents : ElementDependents {
    override fun goingWith(workspaceId: String, elementIds: List<String>): Map<String, Int> {
        val t = ViewsViewTable
        val views = t.select(t.id).where { (t.workspaceId eq workspaceId) and (t.scopeId inList elementIds) }.count().toInt()
        return if (views > 0) mapOf("view" to views) else emptyMap()
    }
}
