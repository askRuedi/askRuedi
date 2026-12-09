package com.askruedi.model.domain

import jakarta.inject.Singleton

private const val DOCUMENTATION = "Documentation"

internal object ModelRules {
    val ELEMENT_DESCRIPTION = HealthRule(
        "missing_element_description", Severity.WARNING, DOCUMENTATION, "Missing description",
        "C4 asks for a short description on every element: its responsibilities at a glance. A diagram shows it on the card.",
        "Open the element and describe it in a sentence or two.",
    )
    val RELATIONSHIP_DESCRIPTION = HealthRule(
        "missing_relationship_description", Severity.WARNING, DOCUMENTATION, "Missing relationship description",
        "The description is the label on the line: what the source does with the target. Without it a diagram shows a bare arrow.",
        "Open the relationship and say what it stands for.",
    )
    val TECHNOLOGY = HealthRule(
        "missing_technology", Severity.WARNING, DOCUMENTATION, "Missing technology",
        "C4 expects a technology on every container and component, such as Kotlin and Quarkus, or PostgreSQL 16.",
        "Open the element and give it its technologies from the catalogue.",
    )
    val UNCONNECTED = HealthRule(
        "unconnected_element", Severity.SUGGESTION, "Connectivity", "Unconnected element",
        "Nothing in the model uses this element and it uses nothing, nor does anything inside it. It may be new, or forgotten.",
        "Review its dependencies. An element that stands alone on purpose needs no change.",
    )
    val ALL = listOf(ELEMENT_DESCRIPTION, RELATIONSHIP_DESCRIPTION, TECHNOLOGY, UNCONNECTED)

    /**
     * Where Model's rules apply in [model]. Pure: no database. They look at people, software
     * systems, containers and components only: a deployment says where software runs, and an
     * instance has no description of its own.
     */
    fun findings(model: Model): List<Finding> {
        val hierarchy = Hierarchy(model.elements.associate { it.id to it.parent })
        val labels = ModelLabels(model)
        val found = mutableListOf<Finding>()
        val connected = hashSetOf<String>()

        for (r in model.relationships) {
            if (r.description.isNullOrBlank()) {
                found += RELATIONSHIP_DESCRIPTION.finding(
                    labels.of(r), "The relationship from ${labels.name(r.source)} to ${labels.name(r.target)} has no description.",
                    relationship = r.id,
                )
            }
            // A relationship of something inside an element connects the element too.
            for (end in listOf(r.source, r.target)) {
                connected += end
                connected += hierarchy.ancestors(end)
            }
        }
        for (e in model.elements.filterNot { it.kind.isDeployment() }) {
            val path = labels.path(e.id)
            if (e.description.isNullOrBlank()) {
                found += ELEMENT_DESCRIPTION.finding(path, "The ${e.kind.label} ${e.name} has no description.", element = e.id)
            }
            if (e.kind.expectsTechnology() && e.technologies.isEmpty()) {
                found += TECHNOLOGY.finding(path, "The ${e.kind.label} ${e.name} has no technology.", element = e.id)
            }
            if (e.id !in connected) {
                found += UNCONNECTED.finding(path, "The ${e.kind.label} ${e.name} has no relationships, and neither has anything inside it.", element = e.id)
            }
        }
        return found
    }
}

/** Model's own part of the health check. */
@Singleton
internal class ModelHealth : HealthChecks {
    override val order = 10
    override val rules = ModelRules.ALL
    override fun findings(workspace: String, model: Model): List<Finding> = ModelRules.findings(model)
}
