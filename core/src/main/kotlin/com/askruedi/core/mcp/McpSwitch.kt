package com.askruedi.core.mcp

import com.askruedi.core.config.RuediConfig
import io.vertx.ext.web.Router
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.event.Observes
import org.jboss.logging.Logger

/**
 * The MCP extension can only be switched off when the application is built. This route makes
 * `ruedi.mcp.enabled` a runtime switch: when it is false, /mcp and everything below answer 404.
 */
@ApplicationScoped
class McpSwitch(private val config: RuediConfig) {

    fun install(@Observes router: Router) {
        if (config.mcp().enabled()) return
        Logger.getLogger(McpSwitch::class.java).info("MCP is switched off (ruedi.mcp.enabled=false)")
        router.route("/mcp*").order(Int.MIN_VALUE).handler { it.response().setStatusCode(404).end() }
    }
}
