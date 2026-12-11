package com.askruedi.core.web

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class FieldError(val field: String, val message: String)

/** An RFC 9457 problem body, plus the stable `code` that callers branch on. */
@Serializable
data class Problem(
    val type: String,
    val title: String,
    val status: Int,
    val detail: String,
    val code: String,
    val errors: List<FieldError> = emptyList(),
    /** For `stale_version`: the record as it is now, so the caller can retry without another read. */
    val current: JsonElement? = null,
    /** For a taken workspace key: a key that is free. */
    val suggestion: String? = null,
)

/** The one exception services throw. REST and MCP both turn it into the same code and message. */
class RuediException(
    val status: Int,
    val code: String,
    val detail: String,
    val errors: List<FieldError> = emptyList(),
    val current: JsonElement? = null,
    val suggestion: String? = null,
) : RuntimeException(detail) {

    fun toProblem() = Problem(
        type = "https://askruedi.com/problems/$code",
        title = TITLES[code] ?: code,
        status = status,
        detail = detail,
        code = code,
        errors = errors,
        current = current,
        suggestion = suggestion,
    )

    companion object {
        const val VALIDATION_FAILED = "validation_failed"
        const val NOT_FOUND = "not_found"
        const val NAME_TAKEN = "name_taken"
        const val KEY_TAKEN = "key_taken"
        const val STALE_VERSION = "stale_version"
        const val RELATIONSHIP_EXISTS = "relationship_exists"
        const val TECHNOLOGY_IN_USE = "technology_in_use"
        const val STORAGE_UNAVAILABLE = "storage_unavailable"

        private val TITLES = mapOf(
            VALIDATION_FAILED to "The request is not valid",
            NOT_FOUND to "Not found",
            NAME_TAKEN to "The name is already in use",
            KEY_TAKEN to "The key is already in use",
            STALE_VERSION to "The record was changed by someone else",
            RELATIONSHIP_EXISTS to "The relationship already exists",
            TECHNOLOGY_IN_USE to "The technology is in use",
            STORAGE_UNAVAILABLE to "File storage is not available",
        )

        fun invalid(field: String, message: String) =
            RuediException(400, VALIDATION_FAILED, "$field: $message", listOf(FieldError(field, message)))

        fun invalid(errors: List<FieldError>) =
            RuediException(400, VALIDATION_FAILED, errors.joinToString("; ") { "${it.field}: ${it.message}" }, errors)

        fun notFound(what: String, id: String) = RuediException(404, NOT_FOUND, "No $what '$id'")

        fun stale(what: String, current: JsonElement) = RuediException(
            409, STALE_VERSION,
            "This $what was changed after you read it. The current record is included; apply your change to it and send it again.",
            current = current,
        )
    }
}

/** Collects field errors so one response can report all of them. */
class Validation {
    private val errors = mutableListOf<FieldError>()

    fun check(condition: Boolean, field: String, message: String) {
        if (!condition) errors += FieldError(field, message)
    }

    fun throwIfInvalid() {
        if (errors.isNotEmpty()) throw RuediException.invalid(errors)
    }
}
