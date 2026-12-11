package com.askruedi.model.domain

import com.askruedi.core.db.Db
import com.askruedi.core.text.nameKey
import jakarta.enterprise.context.ApplicationScoped
import jakarta.enterprise.inject.Instance
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import org.eclipse.microprofile.openapi.annotations.media.Schema
import java.time.Instant

/**
 * How much a finding weighs. Both are advice about the quality of the architecture description:
 * a warning is what C4 or a view's own rule asks for, a suggestion a hint that is often intentional.
 * There is no error: what breaks an invariant is refused by the services and never stored.
 */
@Serializable
@Schema(enumeration = ["warning", "suggestion"])
enum class Severity {
    @SerialName("warning") WARNING,
    @SerialName("suggestion") SUGGESTION,
}

/** One thing the health check looks for. [id] is stable: findings and filters name a rule by it. */
@Serializable
data class HealthRule(
    val id: String,
    val severity: Severity,
    /** What the rule is about, in a word or two: "Documentation", "View coverage". */
    val category: String,
    val title: String,
    /** Why it is reported. */
    val about: String,
    /** What a person or an agent can do about it. Nothing is ever repaired automatically. */
    val resolution: String,
)

/**
 * One place where a rule applies. [id] is the rule and the ids of what it is about, so the same
 * finding has the same id on every check. [subject] and [viewName] are names as they were when checked.
 */
@Serializable
data class Finding(
    val id: String,
    val rule: String,
    val severity: Severity,
    /** Id of the element it is about, if it is about one. */
    val element: String? = null,
    /** Id of the relationship it is about, if it is about one. */
    val relationship: String? = null,
    /** Id of the view it concerns, if any. */
    val view: String? = null,
    /** Id of the technology of the catalogue it is about, if it is about one. */
    val technology: String? = null,
    /** Ids of the elements and relationships it concerns beside what it is about: those that have [technology]. */
    val owners: List<String> = emptyList(),
    val subject: String,
    val viewName: String? = null,
    val detail: String,
)

/** The outcome of one check of a workspace. The counts are of [findings], all of them. */
@Serializable
data class HealthReport(
    val checkedAt: String,
    val elementsChecked: Int,
    val warnings: Int,
    val suggestions: Int,
    /** Every rule that was applied, in the order findings of equal severity are listed. */
    val rules: List<HealthRule>,
    /** Warnings, then suggestions; within one severity by rule, then by subject. */
    val findings: List<Finding>,
)

/** A finding of this rule about [element] or [relationship], and [view] where one is concerned. */
fun HealthRule.finding(
    subject: String,
    detail: String,
    element: String? = null,
    relationship: String? = null,
    view: String? = null,
    viewName: String? = null,
    technology: String? = null,
    owners: List<String> = emptyList(),
) = Finding(
    listOfNotNull(id, element ?: relationship ?: technology, view).joinToString(":"),
    id, severity, element, relationship, view, technology, owners, subject, viewName, detail,
)

/** The names findings call things by. */
class ModelLabels(model: Model) {
    private val byId = model.elements.associateBy { it.id }
    private val hierarchy = Hierarchy(byId.mapValues { it.value.parent })

    fun name(id: String): String = byId[id]?.name ?: "(missing element)"

    /** "Online Shop / Order Service": the element's name after the names of what it sits inside. */
    fun path(id: String): String = (hierarchy.ancestors(id).reversed() + id).joinToString(" / ") { name(it) }

    fun of(relationship: Relationship): String = "${name(relationship.source)} → ${name(relationship.target)}"
}

/**
 * A module's part of the health check: the rules it knows and where they apply. Model has its
 * own; Views adds what only it can tell. [findings] is called inside the check's transaction.
 */
interface HealthChecks {
    /** Where its rules stand among those of the other modules. */
    val order: Int
    val rules: List<HealthRule>
    fun findings(workspace: String, model: Model): List<Finding>
}

/**
 * Checks a workspace. It only reads and only advises: the invariants are enforced by the services
 * on every write. A check that fails throws; it never answers with a clean report instead.
 */
@ApplicationScoped
class HealthService(
    private val db: Db,
    private val models: ModelService,
    private val checks: Instance<HealthChecks>,
) {

    fun check(workspace: String): HealthReport = db.tx {
        val model = models.read(workspace)
        val all = checks.sortedBy { it.order }
        val rules = all.flatMap { it.rules }
        val rank = rules.withIndex().associate { it.value.id to it.index }
        val findings = all.flatMap { it.findings(workspace, model) }
            .distinctBy { it.id }
            .sortedWith(compareBy({ it.severity.ordinal }, { rank[it.rule] }, { nameKey(it.subject) }, { it.id }))
        HealthReport(
            checkedAt = Instant.now().toString(),
            elementsChecked = model.elements.size,
            warnings = findings.count { it.severity == Severity.WARNING },
            suggestions = findings.count { it.severity == Severity.SUGGESTION },
            rules = rules,
            findings = findings,
        )
    }
}
