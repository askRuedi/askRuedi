package com.askruedi

import org.flywaydb.core.Flyway
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path
import java.sql.Connection
import java.util.UUID

/**
 * A database filled by the MVP must come through the later migrations with its model intact.
 * Runs on the database the suite runs on, in a database of its own that it drops afterwards.
 */
class MigrationKeepsMvpDataTest {

    @Test
    fun `people and software systems of the MVP survive the migration to the full model`(@TempDir dir: Path) {
        val kind = System.getProperty("ruedi.db.kind", "sqlite")
        val user = System.getProperty("ruedi.db.username")
        val password = System.getProperty("ruedi.db.password")
        val name = "ruedi_migration_${UUID.randomUUID().toString().take(8)}"
        val server = System.getProperty("ruedi.db.url")
        val url = when (kind) {
            "sqlite" -> "jdbc:sqlite:${dir.resolve("mvp.db")}?foreign_keys=true"
            else -> server.substringBeforeLast('/') + "/" + name
        }
        fun admin(sql: String) = connect(server, user, password).use { c ->
            c.createStatement().use { it.executeUpdate(sql) }
        }
        if (kind != "sqlite") admin("CREATE DATABASE $name")
        try {
            migrate(kind, url, user, password)
        } finally {
            if (kind != "sqlite") admin("DROP DATABASE $name")
        }
    }

    /** Through Flyway's data source, which loads the driver itself: DriverManager does not see it under Quarkus' test class loader. */
    private fun connect(url: String, user: String?, password: String?): Connection =
        Flyway.configure().dataSource(url, user, password).dataSource.connection

    private fun migrate(kind: String, url: String, user: String?, password: String?) {
        fun flyway(target: String?) = Flyway.configure()
            .dataSource(url, user, password)
            .locations("classpath:db/migration/$kind")
            .table("ruedi_schema_history")
            .apply { if (target != null) target(target) }
            .load()

        flyway("202612051300").migrate()
        connect(url, user, password).use { c ->
            c.createStatement().use { s ->
                s.executeUpdate(
                    "INSERT INTO workspace (id, workspace_key, name, name_key, description, created_at, updated_at, version) " +
                        "VALUES ('w1', 'acme', 'Acme', 'acme', NULL, 1, 1, 1)"
                )
                s.executeUpdate(
                    "INSERT INTO model_element (id, workspace_id, kind, name, name_key, description, location, created_at, updated_at, version) " +
                        "VALUES ('p1', 'w1', 'person', 'Customer', 'customer', 'Buys', 'external', 1, 1, 3)"
                )
                s.executeUpdate(
                    "INSERT INTO model_element (id, workspace_id, kind, name, name_key, description, location, created_at, updated_at, version) " +
                        "VALUES ('s1', 'w1', 'software_system', 'Store', 'store', NULL, 'internal', 1, 1, 1)"
                )
            }
        }

        flyway(null).migrate()
        connect(url, user, password).use { c ->
            c.createStatement().use { s ->
                val rows = s.executeQuery("SELECT id, name, external, version, scope_id, parent_id FROM model_element ORDER BY id")
                val seen = mutableListOf<String>()
                while (rows.next()) {
                    seen += listOf(
                        rows.getString("id"), rows.getString("name"), (if (rows.getBoolean("external")) "external" else "internal"),
                        rows.getInt("version").toString(), rows.getString("scope_id"), rows.getString("parent_id") ?: "null",
                    ).joinToString("|")
                }
                assertEquals(listOf("p1|Customer|external|3|w1|null", "s1|Store|internal|1|w1|null"), seen)
            }
        }
    }
}
