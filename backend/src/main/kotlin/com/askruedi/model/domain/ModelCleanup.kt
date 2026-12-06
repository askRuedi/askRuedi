package com.askruedi.model.domain

import com.askruedi.core.workspace.WorkspaceCleanup
import com.askruedi.model.persistence.ModelElementTable
import jakarta.inject.Singleton
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.jdbc.deleteWhere

/**
 * Deleting a workspace removes its elements level by level, deepest first, so that no
 * database has to cascade through the nesting of deployment nodes. What is left (groups,
 * environments, and relationships with any element) the database cascades from the workspace.
 */
@Singleton
internal class ModelCleanup : WorkspaceCleanup {
    override fun beforeDelete(workspaceId: String) {
        val t = ModelElementTable
        val hierarchy = hierarchyOf(workspaceId)
        hierarchy.ids.groupBy { hierarchy.ancestors(it).size }.toSortedMap(reverseOrder()).values.forEach { level ->
            // In slices, to stay below the number of parameters a statement may have.
            level.chunked(500).forEach { slice -> t.deleteWhere { t.id inList slice } }
        }
    }
}
