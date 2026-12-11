import type { Finding, HealthReport, Model, Severity } from "@/api/types"
import { inventoryHref, scopeHref } from "./useModel"

/** The severities, the weightier first, as the report orders its findings. */
export const SEVERITIES: { id: Severity; label: string; plural: string }[] = [
  { id: "warning", label: "Warning", plural: "Warnings" },
  { id: "suggestion", label: "Suggestion", plural: "Suggestions" },
]

export function severityLabel(severity: Severity): string {
  return SEVERITIES.find((s) => s.id === severity)!.label
}

/** What narrows the table of findings. The counts above it never follow this. */
export type FindingFilter = {
  query: string
  severity: string
  category: string
  rule: string
}
export const NO_FINDING_FILTER: FindingFilter = {
  query: "",
  severity: "",
  category: "",
  rule: "",
}

/** The findings that pass the filter, in the report's order. The search reads the rule's title, the subject, the view and the detail. */
export function filterFindings(
  report: HealthReport,
  filter: FindingFilter
): Finding[] {
  const needle = filter.query.trim().toLowerCase()
  const rules = new Map(report.rules.map((rule) => [rule.id, rule]))
  return report.findings.filter(
    (finding) =>
      (!filter.severity || finding.severity === filter.severity) &&
      (!filter.category ||
        rules.get(finding.rule)?.category === filter.category) &&
      (!filter.rule || finding.rule === filter.rule) &&
      (!needle ||
        [
          rules.get(finding.rule)?.title,
          finding.subject,
          finding.viewName,
          finding.detail,
        ].some((text) => text?.toLowerCase().includes(needle)))
  )
}

/**
 * Whether what a finding is about has left the model or the catalogue since the check: they
 * are read apart, so a finding can outlive its element, relationship or technology until the
 * next check. Without the catalogue at hand a technology is taken to be there.
 */
export function isStale(
  finding: Finding,
  model: Model,
  technologies?: { id: string }[]
): boolean {
  return (
    (!!finding.technology &&
      !!technologies &&
      !technologies.some((t) => t.id === finding.technology)) ||
    (!!finding.element &&
      !model.elements.some((e) => e.id === finding.element)) ||
    (!!finding.relationship &&
      !model.relationships.some((r) => r.id === finding.relationship))
  )
}

/**
 * Where Model shows what a finding is about, to look at it and change it there: a
 * relationship in the list of all relationships, an element in its own scope. Nothing when
 * the finding is about neither.
 */
export function targetOf(
  finding: Finding
): { what: "relationship" | "element"; to: string } | null {
  if (finding.relationship) {
    return {
      what: "relationship",
      to: inventoryHref("relationships", {
        relationship: finding.relationship,
      }),
    }
  }
  return finding.element
    ? { what: "element", to: scopeHref(finding.element) }
    : null
}
