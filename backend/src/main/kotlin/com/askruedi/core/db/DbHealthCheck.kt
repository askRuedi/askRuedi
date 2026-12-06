package com.askruedi.core.db

import com.askruedi.core.workspace.WorkspaceTable
import jakarta.enterprise.context.ApplicationScoped
import org.eclipse.microprofile.health.HealthCheck
import org.eclipse.microprofile.health.HealthCheckResponse
import org.eclipse.microprofile.health.Readiness
import org.jetbrains.exposed.v1.jdbc.selectAll

@Readiness
@ApplicationScoped
internal class DbHealthCheck(private val db: Db) : HealthCheck {
    override fun call(): HealthCheckResponse = try {
        db.tx { WorkspaceTable.selectAll().limit(1).count() }
        HealthCheckResponse.named("database").up().withData("kind", db.kind.folder).build()
    } catch (e: Exception) {
        HealthCheckResponse.named("database").down().withData("error", e.message ?: e.javaClass.name).build()
    }
}
