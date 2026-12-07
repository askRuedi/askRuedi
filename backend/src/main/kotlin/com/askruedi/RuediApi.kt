package com.askruedi

import jakarta.ws.rs.core.Application
import org.eclipse.microprofile.openapi.annotations.OpenAPIDefinition
import org.eclipse.microprofile.openapi.annotations.info.Info
import org.eclipse.microprofile.openapi.annotations.info.License

/** The application the modules are assembled into. It also titles the OpenAPI document. */
@OpenAPIDefinition(
    info = Info(
        title = "askRuedi API",
        version = "1",
        description = "Workspaces, their C4 models and the views that draw them. Errors are RFC 9457 problem documents with a stable `code`.",
        license = License(name = "See the repository"),
    ),
)
class RuediApi : Application()
