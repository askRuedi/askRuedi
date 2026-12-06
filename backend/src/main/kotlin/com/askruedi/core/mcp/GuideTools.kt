package com.askruedi.core.mcp

import io.quarkiverse.mcp.server.Tool
import jakarta.enterprise.inject.Instance

internal class GuideTools(private val sections: Instance<GuideSection>) {

    @Tool(
        name = "modeling_guide",
        description = "Read this first. Explains what an askRuedi workspace and model contain, the rules Ruedi enforces, and how to use the other tools.",
        annotations = Tool.Annotations(readOnlyHint = true),
    )
    fun modelingGuide(): String =
        sections.sortedBy { it.order }.joinToString("\n\n") { "# ${it.title}\n${it.text()}" }
}
