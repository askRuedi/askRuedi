package com.askruedi.model.domain

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema

/**
 * What a container is, when it is one of the usual things. C4 leaves this open ("an application or a
 * data store"), so a container may also have no type. The list is closed so that tools can rely on it.
 */
@Serializable
@Schema(
    enumeration = [
        "web_app", "mobile_app", "desktop_app", "command_line_app", "api", "service", "worker",
        "serverless_function", "ai_agent", "ai_function", "database", "message_broker", "object_store", "cache",
    ],
)
enum class ContainerType(val wire: String, val label: String) {
    @SerialName("web_app") WEB_APP("web_app", "Web app"),
    @SerialName("mobile_app") MOBILE_APP("mobile_app", "Mobile app"),
    @SerialName("desktop_app") DESKTOP_APP("desktop_app", "Desktop app"),
    @SerialName("command_line_app") COMMAND_LINE_APP("command_line_app", "Command-line app"),
    @SerialName("api") API("api", "API"),
    @SerialName("service") SERVICE("service", "Service"),
    @SerialName("worker") WORKER("worker", "Worker"),
    @SerialName("serverless_function") SERVERLESS_FUNCTION("serverless_function", "Serverless function"),
    @SerialName("ai_agent") AI_AGENT("ai_agent", "AI agent"),
    @SerialName("ai_function") AI_FUNCTION("ai_function", "AI function"),
    @SerialName("database") DATABASE("database", "Database"),
    @SerialName("message_broker") MESSAGE_BROKER("message_broker", "Message broker"),
    @SerialName("object_store") OBJECT_STORE("object_store", "File or object store"),
    @SerialName("cache") CACHE("cache", "Cache");

    companion object {
        fun parse(value: String): ContainerType? = entries.firstOrNull { it.wire == value }
    }
}
