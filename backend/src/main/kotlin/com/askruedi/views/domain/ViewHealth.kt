package com.askruedi.views.domain

import com.askruedi.model.domain.Finding
import com.askruedi.model.domain.HealthChecks
import com.askruedi.model.domain.HealthRule
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.Model
import com.askruedi.model.domain.ModelLabels
import com.askruedi.model.domain.Severity
import com.askruedi.model.domain.finding
import jakarta.inject.Singleton

private const val COVERAGE = "View coverage"

internal val MISSING_FROM_VIEW = HealthRule(
    "element_missing_from_view", Severity.WARNING, COVERAGE, "Element missing from view",
    "The element fits the view by the rule of its kind of diagram and is not on it. This is what the notice on the view reports.",
    "Open the view and add the element if it belongs there. Leaving it off on purpose is valid: " +
        "dismiss the notice on the view and this finding goes.",
)
internal val MISSING_COMPONENT_VIEW = HealthRule(
    "missing_component_view", Severity.SUGGESTION, COVERAGE, "Missing component view",
    "The container has components and no component diagram shows them. C4 does not ask for one of every container.",
    "Review whether a component diagram of it is worth keeping, and create one if so.",
)

/**
 * What Views adds to the health check. What is missing from a view is what [ViewService] reports as
 * pending on it, so an element taken off a view by hand, or dismissed there, is no finding.
 */
@Singleton
internal class ViewHealth(private val views: ViewService) : HealthChecks {
    override val order = 20
    override val rules = listOf(MISSING_FROM_VIEW, MISSING_COMPONENT_VIEW)

    override fun findings(workspace: String, model: Model): List<Finding> {
        val labels = ModelLabels(model)
        val pending = views.pendingAll(workspace)
        val missing = pending.flatMap { (view, pending) ->
            pending.add.map { element ->
                MISSING_FROM_VIEW.finding(
                    labels.path(element),
                    "${labels.name(element)} fits the ${view.kind.label} \"${view.name}\" and is not on it.",
                    element = element, view = view.id, viewName = view.name,
                )
            }
        }
        val drawn = pending.filter { it.first.kind == ViewKind.COMPONENT }.mapNotNullTo(hashSetOf()) { it.first.scope }
        val withComponents = model.elements.filter { it.kind == Kind.COMPONENT }.mapNotNullTo(linkedSetOf()) { it.parent }
        val undrawn = (withComponents - drawn).map { container ->
            MISSING_COMPONENT_VIEW.finding(
                labels.path(container),
                "${labels.name(container)} has components and no component diagram.",
                element = container,
            )
        }
        return missing + undrawn
    }
}
