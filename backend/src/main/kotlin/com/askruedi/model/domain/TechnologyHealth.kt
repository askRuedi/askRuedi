package com.askruedi.model.domain

import com.askruedi.core.text.nameKey
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Technology
import com.askruedi.technology.domain.TechnologyService
import jakarta.inject.Singleton

private const val TECHNOLOGY = "Technology"

/**
 * What the health check says about the technologies the model uses. Only states the services
 * allow are looked for: a reference to a missing technology, one twice on an owner or one of
 * another workspace cannot be stored, so no rule asks for them. One finding per technology,
 * naming every element and relationship that has it.
 */
internal object TechnologyRules {
    val DEPRECATED = HealthRule(
        "deprecated_technology_in_use", Severity.WARNING, TECHNOLOGY, "Deprecated technology in use",
        "The catalogue marks the technology Deprecated, and elements or relationships still have it. " +
            "The assignments stay valid: they are what a migration away from it has to cover.",
        "Review the affected elements and relationships and plan a replacement where one is due. " +
            "Nothing is reassigned or removed automatically.",
    )
    val RETIRED = HealthRule(
        "retired_technology_in_use", Severity.WARNING, TECHNOLOGY, "Retired technology in use",
        "The catalogue marks the technology Retired, and elements or relationships still have it: " +
            "either the model has not followed the change, or the technology is not retired yet.",
        "Open each affected element or relationship and give it what replaced the technology, " +
            "or set the technology's lifecycle back if it is still in use.",
    )
    val NAME_IS_ALIAS = HealthRule(
        "technology_name_is_alias", Severity.SUGGESTION, TECHNOLOGY, "Possible duplicate technology",
        "Another technology lists this technology's name as an alias. A name always wins over an alias, so that " +
            "alias never applies, and the two may be one technology under two names.",
        "Compare the two. If they are the same, merge them on the technology's page; if not, remove the alias from the other.",
    )
    val ALL = listOf(DEPRECATED, RETIRED, NAME_IS_ALIAS)

    /** Where the rules apply to [model] and its [catalogue]. Pure: no database. */
    fun findings(model: Model, catalogue: List<Technology>): List<Finding> {
        val owners = hashMapOf<String, MutableList<String>>()
        for (e in model.elements) e.technologies.forEach { owners.getOrPut(it) { mutableListOf() } += e.id }
        for (r in model.relationships) r.technologies.forEach { owners.getOrPut(it) { mutableListOf() } += r.id }
        val elements = model.elements.mapTo(hashSetOf()) { it.id }

        val found = mutableListOf<Finding>()
        for (t in catalogue) {
            val rule = when (t.lifecycle) {
                Lifecycle.DEPRECATED -> DEPRECATED
                Lifecycle.RETIRED -> RETIRED
                else -> null
            }
            val users = owners[t.id].orEmpty()
            if (rule != null && users.isNotEmpty()) {
                val e = users.count { it in elements }
                val what = listOfNotNull(
                    count(e, "element").takeIf { e > 0 },
                    count(users.size - e, "relationship").takeIf { users.size > e },
                ).joinToString(" and ")
                found += rule.finding(
                    t.name, "${t.name} is ${t.lifecycle.label()} and still assigned to $what.",
                    technology = t.id, owners = users,
                )
            }
            val aliasing = catalogue.filter { other -> other.id != t.id && other.aliases.any { nameKey(it) == nameKey(t.name) } }
            if (aliasing.isNotEmpty()) {
                found += NAME_IS_ALIAS.finding(
                    t.name,
                    "${aliasing.joinToString(" and ") { it.name }} ${if (aliasing.size == 1) "lists" else "list"} " +
                        "\"${t.name}\" as an alias, and ${t.name} is a technology of its own.",
                    technology = t.id,
                )
            }
        }
        return found
    }

    private fun count(n: Int, what: String) = "$n $what${if (n == 1) "" else "s"}"
    private fun Lifecycle.label() = name.lowercase().replaceFirstChar { it.uppercase() }
}

/** The technology part of Model's health check: Model is what assigns technologies. */
@Singleton
internal class TechnologyHealth(private val technologies: TechnologyService) : HealthChecks {
    override val order = 15
    override val rules = TechnologyRules.ALL
    override fun findings(workspace: String, model: Model): List<Finding> =
        TechnologyRules.findings(model, technologies.all(workspace))
}
