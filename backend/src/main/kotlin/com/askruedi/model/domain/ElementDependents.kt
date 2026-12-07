package com.askruedi.model.domain

/**
 * Another module's part in deleting elements: what of its own goes with them, as a count per
 * kind of thing, for example "view" to 2. Called in the delete's transaction, before anything goes.
 */
interface ElementDependents {
    fun goingWith(workspaceId: String, elementIds: List<String>): Map<String, Int>
}
