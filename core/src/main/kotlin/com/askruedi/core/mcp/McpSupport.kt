package com.askruedi.core.mcp

import com.askruedi.core.web.FieldError
import com.askruedi.core.web.RuediException
import io.quarkiverse.mcp.server.ToolResponse
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement

/** Compact output for agents: one line, no nulls, no indentation. */
val McpJson = Json { encodeDefaults = false; explicitNulls = false }

@Serializable
data class ToolError(
    val code: String,
    val message: String,
    val errors: List<FieldError> = emptyList(),
    val current: JsonElement? = null,
    val suggestion: String? = null,
)

/** Runs a tool body. A [RuediException] becomes a failed result carrying the same code REST would send. */
inline fun tool(block: () -> String): ToolResponse = try {
    ToolResponse.success(block())
} catch (e: RuediException) {
    ToolResponse.error(McpJson.encodeToString(ToolError.serializer(), ToolError(e.code, e.detail, e.errors, e.current, e.suggestion)))
}

/** A section of the modeling guide. Each module contributes its own. */
interface GuideSection {
    val order: Int
    val title: String
    fun text(): String
}
