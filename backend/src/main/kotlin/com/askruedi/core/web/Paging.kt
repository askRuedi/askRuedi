package com.askruedi.core.web

import kotlinx.serialization.Serializable

@Serializable
data class Page<T>(val items: List<T>, val total: Long, val page: Int, val size: Int)

/** A validated request for one page of a list. `page` starts at 1. */
data class PageRequest(val page: Int, val size: Int, val sortField: String, val descending: Boolean) {
    val offset: Long get() = (page - 1).toLong() * size

    companion object {
        const val DEFAULT_SIZE = 25
        const val MAX_SIZE = 200

        /** [sort] looks like `name,asc`. [sortable] lists the fields a caller may sort by. */
        fun of(page: Int?, size: Int?, sort: String?, sortable: Set<String>, defaultSort: String): PageRequest {
            val v = Validation()
            val p = page ?: 1
            val s = size ?: DEFAULT_SIZE
            v.check(p >= 1, "page", "starts at 1")
            v.check(s in 1..MAX_SIZE, "size", "must be between 1 and $MAX_SIZE")
            val parts = (sort ?: defaultSort).split(",").map { it.trim() }
            val field = parts[0]
            val direction = parts.getOrElse(1) { "asc" }.lowercase()
            v.check(field in sortable, "sort", "must be one of ${sortable.sorted().joinToString(", ")}")
            v.check(direction == "asc" || direction == "desc", "sort", "direction must be asc or desc")
            v.throwIfInvalid()
            return PageRequest(p, s, field, direction == "desc")
        }
    }
}
