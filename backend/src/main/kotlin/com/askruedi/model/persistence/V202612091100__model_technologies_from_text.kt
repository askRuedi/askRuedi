package com.askruedi.model.persistence

import com.askruedi.core.text.nameKey
import com.askruedi.technology.domain.technologyNames
import jakarta.inject.Singleton
import org.flywaydb.core.api.migration.BaseJavaMigration
import org.flywaydb.core.api.migration.Context
import org.jboss.logging.Logger
import java.util.UUID

/**
 * Turns the technology texts of elements and relationships into entries of each workspace's
 * catalogue and ordered references to them. Every text is split at its commas by
 * [technologyNames], the same function later writes of such a text use. It is in Kotlin and not
 * in SQL because names are compared in the form [nameKey] gives them, which no database computes.
 *
 * The texts themselves stay in `technology_before_catalogue`. An owner that already has
 * references is left alone and a name the catalogue already has is reused, so running it twice
 * changes nothing. Flyway runs it in one transaction.
 */
@Singleton
@Suppress("ClassName")
class V202612091100__model_technologies_from_text : BaseJavaMigration() {

    private val log = Logger.getLogger("com.askruedi.migration.technologies")

    override fun migrate(context: Context) {
        val c = context.connection
        val now = System.currentTimeMillis()

        // The catalogues as they are: workspace id to (name key to technology id).
        val catalogues = HashMap<String, MutableMap<String, String>>()
        c.createStatement().use { s ->
            s.executeQuery("SELECT id, workspace_id, name_key FROM technology_technology").use { rows ->
                while (rows.next()) catalogues.getOrPut(rows.getString(2)) { HashMap() }[rows.getString(3)] = rows.getString(1)
            }
        }
        val create = c.prepareStatement(
            "INSERT INTO technology_technology (id, workspace_id, name, name_key, lifecycle, radar, aliases, tags, created_at, updated_at, version) " +
                "VALUES (?, ?, ?, ?, 'unknown', 'unclassified', '[]', '[]', ?, ?, 1)",
        )
        var texts = 0
        var created = 0
        var references = 0
        val odd = mutableListOf<String>()

        for ((table, owner, links) in listOf(
            Triple("model_element", "element_id", "model_element_technology"),
            Triple("model_relationship", "relationship_id", "model_relationship_technology"),
        )) {
            val done = HashSet<String>()
            c.createStatement().use { s ->
                s.executeQuery("SELECT DISTINCT $owner FROM $links").use { rows -> while (rows.next()) done += rows.getString(1) }
            }
            val owners = mutableListOf<Triple<String, String, String>>()
            c.createStatement().use { s ->
                s.executeQuery(
                    "SELECT id, workspace_id, technology_before_catalogue FROM $table WHERE technology_before_catalogue IS NOT NULL ORDER BY created_at, id",
                ).use { rows -> while (rows.next()) owners += Triple(rows.getString(1), rows.getString(2), rows.getString(3)) }
            }
            c.prepareStatement("INSERT INTO $links ($owner, technology_id, ordinal) VALUES (?, ?, ?)").use { link ->
                for ((id, workspaceId, text) in owners) {
                    if (id in done) continue
                    texts++
                    val catalogue = catalogues.getOrPut(workspaceId) { HashMap() }
                    technologyNames(text).forEachIndexed { index, name ->
                        // A comma inside brackets was most likely not meant to separate; it is split all the same, and said.
                        if (name.count { it == '(' || it == '[' } != name.count { it == ')' || it == ']' }) odd += "'$text' ($table $id)"
                        val technology = catalogue.getOrPut(nameKey(name)) {
                            UUID.randomUUID().toString().also { new ->
                                create.setString(1, new)
                                create.setString(2, workspaceId)
                                create.setString(3, name)
                                create.setString(4, nameKey(name))
                                create.setLong(5, now)
                                create.setLong(6, now)
                                create.executeUpdate()
                                created++
                            }
                        }
                        link.setString(1, id)
                        link.setString(2, technology)
                        link.setInt(3, index)
                        link.executeUpdate()
                        references++
                    }
                }
            }
        }
        create.close()
        log.infof(
            "Technology catalogue: %d technology texts became %d references to %d new technologies in %d workspaces. " +
                "The texts are kept in technology_before_catalogue.",
            texts, references, created, catalogues.size,
        )
        odd.distinct().forEach { log.warnf("Technology catalogue: split at a comma inside brackets, please check: %s", it) }
    }
}
