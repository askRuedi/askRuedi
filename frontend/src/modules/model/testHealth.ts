import type { Finding, HealthReport, HealthRule } from "@/api/types"
import type { bookshop } from "./testModel"

/** Builders for the health reports the tests work on. Not part of the app. */
const rule = (
  id: string,
  severity: HealthRule["severity"],
  title: string,
  category = "Documentation"
): HealthRule => ({
  id,
  severity,
  title,
  category,
  about: `Why ${title} matters.`,
  resolution: `Resolve ${title}.`,
})

const RULES = [
  rule("missing_technology", "warning", "Missing technology"),
  rule(
    "missing_relationship_description",
    "warning",
    "Missing relationship description"
  ),
  rule("element_missing_from_view", "warning", "Element missing from view"),
  rule("unconnected_element", "suggestion", "Unconnected element"),
  rule(
    "deprecated_technology_in_use",
    "warning",
    "Deprecated technology in use",
    "Technology"
  ),
]

export const finding = (rule: string, more: Partial<Finding>): Finding => ({
  id: [rule, more.element ?? more.relationship ?? more.technology, more.view]
    .filter(Boolean)
    .join(":"),
  rule,
  severity: RULES.find((r) => r.id === rule)!.severity,
  subject: "Online Store / Web App",
  detail: `About ${rule}.`,
  ...more,
})

/** A report about the bookshop: one warning each about an element, a relationship and a view, and a suggestion. */
export function report(
  { model, web, buys }: ReturnType<typeof bookshop>,
  findings?: Finding[]
): HealthReport {
  const all = findings ?? [
    finding("missing_technology", { element: web.id }),
    finding("missing_relationship_description", {
      relationship: buys.id,
      subject: "Shopper → Web App",
    }),
    finding("element_missing_from_view", {
      element: web.id,
      view: "view-1",
      viewName: "Online Store: containers",
    }),
    finding("unconnected_element", { element: web.id }),
  ]
  return {
    checkedAt: "2026-12-08T14:03:22Z",
    elementsChecked: model.elements.length,
    warnings: all.filter((f) => f.severity === "warning").length,
    suggestions: all.filter((f) => f.severity === "suggestion").length,
    rules: RULES,
    findings: all,
  }
}
