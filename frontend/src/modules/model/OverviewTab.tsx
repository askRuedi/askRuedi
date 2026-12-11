import { Link } from "react-router-dom"

import type { Element, Model } from "@/api/types"
import { Card } from "@/components/ui/card"
import { Contributed } from "@/shell/DetailSections"
import { ELEMENT_SUBJECT, kindInfo, labelOf } from "./kinds"
import {
  breakdownOf,
  childKindsOf,
  childrenOf,
  relationshipsOf,
  typeLabelOf,
} from "./scope"
import { scopeHref } from "./useModel"

/** One figure of an overview. Other modules use it for the figures they add. */
export function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card size="sm" className="gap-1 px-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
    </Card>
  )
}

/** The properties of an element as the model holds them, each only where its kind has it. */
export function propertiesOf(
  model: Model,
  element: Element
): [string, string][] {
  const info = kindInfo(element.kind)
  const parent = element.parent
    ? labelOf(model, element.parent)
    : (model.deploymentEnvironments.find((e) => e.id === element.environment)
        ?.name ?? "Workspace root")
  const rows: [string, string | null | undefined | false][] = [
    ["Name", element.name],
    ["C4 kind", info?.singular],
    ["Type", info?.fields.containerType && typeLabelOf(element)],
    [
      "Scope",
      info?.fields.external && (element.external ? "External" : "Internal"),
    ],
    [
      "Technologies",
      element.technology ??
        // C4 expects one on these two; elsewhere an empty list is not worth a line.
        ((element.kind === "container" || element.kind === "component") && "—"),
    ],
    ["Instances", info?.fields.instances && element.instances],
    ["Instance of", element.instanceOf && labelOf(model, element.instanceOf)],
    ["Description", info?.instantiates ? null : (element.description ?? "—")],
    ["Parent", parent],
    ["Group", model.groups.find((g) => g.id === element.group)?.name],
  ]
  return rows.filter((row): row is [string, string] => Boolean(row[1]))
}

/**
 * The Overview tab: figures and properties of the scope, read from the model the other tabs
 * read. Nothing is edited here; "Edit in details" leads to the form in the details pane.
 */
export function OverviewTab({
  workspace,
  model,
  element,
}: {
  workspace: string
  model: Model
  element: Element
}) {
  const info = kindInfo(element.kind)
  const children = childrenOf(model, element.id)
  const breakdown = breakdownOf(children.filter((c) => c.kind === "container"))
  const most = Math.max(...breakdown.map(([, count]) => count))
  return (
    <div className="grid gap-8 pt-6">
      <section aria-labelledby="summary">
        <h2 id="summary" className="text-lg font-semibold tracking-tight">
          Architecture summary
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A summary of this {info?.singular.toLowerCase()}, to read. It changes
          with the model.
        </p>
        <dl className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-4">
          {childKindsOf(element.kind).map((kind) => (
            <Metric
              key={kind.kind}
              label={`Direct ${kind.plural.toLowerCase()}`}
              value={children.filter((c) => c.kind === kind.kind).length}
            />
          ))}
          <Metric
            label="Relationships"
            value={relationshipsOf(model, element.id, false).length}
          />
          {info?.deployment ? null : (
            <Contributed
              workspace={workspace}
              subject={ELEMENT_SUBJECT}
              subjectId={element.id}
              place="metrics"
            />
          )}
        </dl>
      </section>
      <section aria-labelledby="properties">
        <div className="flex items-baseline justify-between">
          <h2 id="properties" className="text-lg font-semibold tracking-tight">
            Properties
          </h2>
          <Link
            to={scopeHref(element.id, "overview")}
            state={{ focus: "Name" }}
            className="text-sm text-link underline-offset-3 hover:underline"
          >
            Edit in details →
          </Link>
        </div>
        <dl className="mt-2 text-sm">
          {propertiesOf(model, element).map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[10rem_1fr] border-b py-3"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      {breakdown.length > 1 ? (
        <section aria-labelledby="breakdown">
          <h2 id="breakdown" className="text-lg font-semibold tracking-tight">
            Container breakdown
          </h2>
          <dl className="mt-3 grid gap-3 text-sm">
            {breakdown.map(([label, count]) => (
              <div
                key={label}
                className="grid grid-cols-[10rem_1fr_2rem] items-center gap-2"
              >
                <dt>{label}</dt>
                <dd className="contents">
                  <span aria-hidden className="h-2.5 rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${(count / most) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-muted-foreground tabular-nums">
                    {count}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  )
}
