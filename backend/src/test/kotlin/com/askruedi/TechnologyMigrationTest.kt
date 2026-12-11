package com.askruedi

import com.askruedi.model.persistence.V202612091300__model_technologies_from_text
import io.quarkus.test.junit.QuarkusTest
import org.flywaydb.core.Flyway
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path
import java.sql.Connection
import java.util.UUID

/**
 * A database from before the technology catalogue comes through the migration with every
 * technology text split at its commas, per workspace, in order. Runs on the database the suite
 * runs on, in a database of its own that it drops afterwards. A Quarkus test only so that the
 * migration is loaded the way the app loads it, which is what the coverage report sees.
 */
@QuarkusTest
class TechnologyMigrationTest {

    @Test
    fun `technology texts become catalogue entries and ordered references, once`(@TempDir dir: Path) {
        val kind = System.getProperty("ruedi.db.kind", "sqlite")
        val user = System.getProperty("ruedi.db.username")
        val password = System.getProperty("ruedi.db.password")
        val name = "ruedi_migration_${UUID.randomUUID().toString().take(8)}"
        val server = System.getProperty("ruedi.db.url")
        val url = when (kind) {
            "sqlite" -> "jdbc:sqlite:${dir.resolve("before.db")}?foreign_keys=true"
            else -> server.substringBeforeLast('/') + "/" + name
        }
        fun admin(sql: String) = connect(server, user, password).use { c -> c.createStatement().use { it.executeUpdate(sql) } }
        if (kind != "sqlite") admin("CREATE DATABASE $name")
        try {
            migrate(kind, url, user, password)
        } finally {
            if (kind != "sqlite") admin("DROP DATABASE $name")
        }
    }

    private fun connect(url: String, user: String?, password: String?): Connection =
        Flyway.configure().dataSource(url, user, password).dataSource.connection

    private fun migrate(kind: String, url: String, user: String?, password: String?) {
        fun flyway(target: String?) = Flyway.configure()
            .dataSource(url, user, password)
            .locations("classpath:db/migration/$kind")
            .table("ruedi_schema_history")
            .javaMigrations(V202612091300__model_technologies_from_text())
            .apply { if (target != null) target(target) }
            .load()
        fun <T> sql(block: (java.sql.Statement) -> T): T = connect(url, user, password).use { c -> c.createStatement().use(block) }
        fun rows(query: String): List<String> = sql { s ->
            val result = s.executeQuery(query)
            val columns = result.metaData.columnCount
            buildList { while (result.next()) add((1..columns).joinToString("|") { result.getString(it) ?: "null" }) }
        }

        // The schema as it was before the catalogue, filled the way the app filled it.
        flyway("202612071000").migrate()
        sql { s ->
            fun workspace(id: String) = s.executeUpdate(
                "INSERT INTO workspace (id, workspace_key, name, name_key, description, created_at, updated_at, version) " +
                    "VALUES ('$id', '$id', '$id', '$id', NULL, 1, 1, 1)",
            )
            fun element(id: String, ws: String, kind: String, parent: String?, technology: String?, at: Int) = s.executeUpdate(
                "INSERT INTO model_element (id, workspace_id, kind, name, name_key, parent_id, scope_id, technology, created_at, updated_at, version) " +
                    "VALUES ('$id', '$ws', '$kind', '$id', '$id', ${parent?.let { "'$it'" } ?: "NULL"}, '${parent ?: ws}', " +
                    "${technology?.let { "'$it'" } ?: "NULL"}, $at, $at, 4)",
            )
            fun relationship(id: String, ws: String, source: String, target: String, technology: String?) = s.executeUpdate(
                "INSERT INTO model_relationship (id, workspace_id, source_id, target_id, description_key, description_hash, technology, created_at, updated_at, version) " +
                    "VALUES ('$id', '$ws', '$source', '$target', '', '$id', ${technology?.let { "'$it'" } ?: "NULL"}, 1, 1, 2)",
            )
            workspace("w1")
            workspace("w2")
            element("s1", "w1", "software_system", null, null, 1)
            element("c1", "w1", "container", "s1", "Spring Boot, Java", 2)
            element("c2", "w1", "container", "s1", " Java, , java, Spring Boot ", 3)
            element("c3", "w1", "container", "s1", "PostgreSQL 16", 4)
            element("c4", "w1", "container", "s1", "", 5)
            element("c5", "w1", "container", "s1", "JAVA / Kotlin and Go", 6)
            relationship("r1", "w1", "c1", "c2", "gRPC,HTTP/2,grpc")
            relationship("r2", "w1", "c2", "c3", null)
            element("s2", "w2", "software_system", null, null, 1)
            element("c6", "w2", "container", "s2", "java", 2)
        }

        // The catalogue as it was while a technology had a lifecycle: where there is no recommendation
        // the lifecycle becomes one, and a recommendation someone gave stays.
        flyway("202612111000").migrate()
        // Run again by force, on the schema it was written for: the end of the test shows nothing was added.
        connect(url, user, password).use { c ->
            c.autoCommit = false
            V202612091300__model_technologies_from_text().migrate(object : org.flywaydb.core.api.migration.Context {
                override fun getConfiguration() = flyway(null).configuration
                override fun getConnection() = c
            })
            c.commit()
        }
        sql { s ->
            s.executeUpdate("UPDATE technology_technology SET lifecycle = 'deprecated' WHERE name = 'gRPC'")
            s.executeUpdate("UPDATE technology_technology SET lifecycle = 'active' WHERE name = 'Spring Boot'")
            s.executeUpdate("UPDATE technology_technology SET lifecycle = 'retired', radar = 'trial' WHERE name = 'HTTP/2'")
            s.executeUpdate("UPDATE technology_technology SET lifecycle = 'planned' WHERE name = 'PostgreSQL 16'")
        }
        flyway(null).migrate()

        val expected = listOf(
            "c1|Spring Boot|0", "c1|Java|1",
            "c2|Java|0", "c2|Spring Boot|1",
            "c3|PostgreSQL 16|0",
            "c5|JAVA / Kotlin and Go|0",
            "c6|java|0",
        )
        val elementLinks =
            "SELECT l.element_id, t.name, l.ordinal FROM model_element_technology l JOIN technology_technology t ON t.id = l.technology_id " +
                "ORDER BY l.element_id, l.ordinal"
        assertEquals(expected, rows(elementLinks))
        assertEquals(
            listOf("r1|gRPC|0", "r1|HTTP/2|1"),
            rows(
                "SELECT l.relationship_id, t.name, l.ordinal FROM model_relationship_technology l JOIN technology_technology t ON t.id = l.technology_id " +
                    "ORDER BY l.relationship_id, l.ordinal",
            ),
        )
        // One entry per name and workspace, spelt as it was first written; the other workspace has its own.
        val catalogue = "SELECT workspace_id, name, radar FROM technology_technology ORDER BY workspace_id, name_key"
        assertEquals(
            listOf(
                "w1|gRPC|hold", "w1|HTTP/2|trial", "w1|Spring Boot|adopt",
                "w1|Java|unclassified", "w1|JAVA / Kotlin and Go|unclassified", "w1|PostgreSQL 16|unclassified",
                "w2|java|unclassified",
            ).sorted(),
            rows(catalogue).sorted(),
        )
        // The texts are kept as they were, and nothing else about the owners changed.
        assertEquals(
            listOf("c1|Spring Boot, Java|4", "c2| Java, , java, Spring Boot |4", "c3|PostgreSQL 16|4", "c4||4", "c5|JAVA / Kotlin and Go|4", "s1|null|4"),
            rows("SELECT id, technology_before_catalogue, version FROM model_element WHERE workspace_id = 'w1' ORDER BY id"),
        )
        assertEquals(listOf("r1|gRPC,HTTP/2,grpc|2", "r2|null|2"), rows("SELECT id, technology_before_catalogue, version FROM model_relationship ORDER BY id"))

        // It was run again by force above, and nothing was added.
        assertEquals(expected, rows(elementLinks))
        assertEquals(7, rows(catalogue).size)
    }
}
