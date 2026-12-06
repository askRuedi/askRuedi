package com.askruedi.core.web

import com.askruedi.core.config.RuediConfig
import com.askruedi.core.db.Db
import jakarta.ws.rs.GET
import jakarta.ws.rs.Path
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.config.inject.ConfigProperty

@Serializable
data class McpInfo(val enabled: Boolean, val path: String)

@Serializable
data class Info(val name: String, val version: String, val database: String, val mcp: McpInfo)

@Path("/info")
internal class InfoResource(
    private val config: RuediConfig,
    private val db: Db,
    @param:ConfigProperty(name = "quarkus.application.version") private val version: String,
) {
    @GET
    fun info(): Info = Info(
        name = "askRuedi",
        version = version,
        database = db.kind.folder,
        mcp = McpInfo(enabled = config.mcp().enabled(), path = "/mcp"),
    )
}
