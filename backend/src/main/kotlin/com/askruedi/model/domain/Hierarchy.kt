package com.askruedi.model.domain

import com.askruedi.model.persistence.ModelElementTable
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.jdbc.select

/** Which element sits inside which, for one workspace. */
internal class Hierarchy(private val parentOf: Map<String, String?>) {

    /** Every element of the workspace. */
    val ids: Set<String> get() = parentOf.keys

    private val childrenOf: Map<String, List<String>> =
        parentOf.entries.filter { it.value != null }.groupBy({ it.value!! }, { it.key })

    /**
     * The parent, its parent and so on, nearest first. The rules never let the links form a
     * cycle; should one exist anyway, the walk stops where it would repeat instead of running forever.
     */
    fun ancestors(id: String): List<String> {
        val seen = linkedSetOf<String>()
        var current = parentOf[id]
        while (current != null && current != id && seen.add(current)) current = parentOf[current]
        return seen.toList()
    }

    fun isAncestor(ancestor: String, of: String): Boolean = ancestor in ancestors(of)

    /** Everything inside [id], one list per level, children first. Each element appears once, even in a cycle. */
    fun descendantsByDepth(id: String): List<List<String>> {
        val seen = mutableSetOf(id)
        val levels = mutableListOf<List<String>>()
        var level = childrenOf[id].orEmpty().filter { seen.add(it) }
        while (level.isNotEmpty()) {
            levels += level
            level = level.flatMap { childrenOf[it].orEmpty() }.filter { seen.add(it) }
        }
        return levels
    }

    fun descendants(id: String): List<String> = descendantsByDepth(id).flatten()
}

/** Reads the parent links of a workspace. Call it inside a transaction. */
internal fun hierarchyOf(workspaceId: String): Hierarchy {
    val t = ModelElementTable
    return Hierarchy(t.select(t.id, t.parentId).where { t.workspaceId eq workspaceId }.associate { it[t.id] to it[t.parentId] })
}
