package com.askruedi.core.mcp

import com.askruedi.core.web.FieldError
import com.askruedi.core.web.RuediException
import io.quarkiverse.mcp.server.GlobalGuardrail
import io.quarkiverse.mcp.server.ToolCallException
import io.quarkiverse.mcp.server.ToolInputGuardrail
import jakarta.inject.Singleton

/**
 * Refuses arguments a tool does not declare. Updates only change the fields they are given, so a
 * misspelled argument would otherwise be ignored and the call would still succeed.
 */
@GlobalGuardrail
@Singleton
class UnknownArgumentGuardrail : ToolInputGuardrail {
    override fun apply(context: ToolInputGuardrail.ToolInputContext) {
        val known = context.tool.arguments().map { it.name() }.toSet()
        val unknown = context.arguments.fieldNames().filter { it !in known }
        if (unknown.isEmpty()) return
        val error = ToolError(
            RuediException.VALIDATION_FAILED,
            "Unknown argument(s): ${unknown.joinToString(", ")}. This tool accepts: ${known.sorted().joinToString(", ")}.",
            unknown.map { FieldError(it, "is not an argument of this tool") },
        )
        throw ToolCallException(McpJson.encodeToString(ToolError.serializer(), error))
    }
}
