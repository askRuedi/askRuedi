package com.askruedi.core.workspace

/**
 * A module's part in deleting a workspace. The database cascades the delete to everything in
 * the workspace, but MySQL cascades at most 15 levels deep; a module whose records nest deeper
 * removes them itself, deepest first, in the delete's transaction, before the workspace goes.
 */
interface WorkspaceCleanup {
    fun beforeDelete(workspaceId: String)
}
