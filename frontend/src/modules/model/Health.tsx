import { Link, useNavigate } from "react-router-dom"
import {
  ArrowUpRightIcon,
  LightbulbIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react"

import type { Model, Severity } from "@/api/types"
import { useKept } from "@/app/kept"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { Contributed } from "@/shell/DetailSections"
import {
  filterFindings,
  isStale,
  NO_FINDING_FILTER,
  SEVERITIES,
  severityLabel,
  targetOf,
} from "./health"
import { FINDING_VIEW_SUBJECT } from "./kinds"
import { useHealth, useRefresh } from "./queries"
import { Select } from "./Select"
import { inventoryHref, useModel } from "./useModel"

/** A severity is said in words and by an icon; the colour only repeats it. */
const LOOK: Record<Severity, { icon: LucideIcon; colour: string }> = {
  warning: {
    icon: TriangleAlertIcon,
    colour: "text-amber-700 dark:text-amber-400",
  },
  suggestion: { icon: LightbulbIcon, colour: "text-sky-700 dark:text-sky-400" },
}

function SeverityLabel({ severity }: { severity: Severity }) {
  const { icon: Icon, colour } = LOOK[severity]
  return (
    <span className={cn("inline-flex items-center gap-1.5", colour)}>
      <Icon aria-hidden className="size-3.5" />
      {severityLabel(severity)}
    </span>
  )
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString()
const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`

/**
 * The count beside the shortcut: the warnings. Nothing while there is no answer, and nothing
 * after a check that failed: an old count is not the current one.
 */
export function HealthCount({ workspace }: { workspace: string }) {
  const { data, isError, isFetching } = useHealth(workspace)
  if (!data || isError || data.warnings === 0) return null
  const label = plural(data.warnings, "warning")
  return (
    <span
      title={label}
      className={cn("ml-auto pr-1", isFetching && "opacity-50")}
    >
      <span
        aria-hidden
        className={cn(
          "text-xs font-semibold tabular-nums",
          LOOK.warning.colour
        )}
      >
        {data.warnings}
      </span>
      <span className="sr-only">, {label}</span>
    </span>
  )
}

/** One figure of the check. A dash while there is none to show. */
function Count({
  label,
  value,
  colour,
}: {
  label: string
  value: number | undefined
  colour?: string
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 text-2xl font-semibold tabular-nums", colour)}>
        {value ?? "—"}
      </dd>
    </div>
  )
}

/**
 * The health check of the workspace: advice about the quality of its model and views. It
 * only reads and links; nothing is repaired from here. The figures are of the whole check,
 * whatever the table below is narrowed to.
 */
export function HealthPanel({
  workspace,
  model,
  selectedId,
}: {
  workspace: string
  model: Model
  selectedId: string | null
}) {
  const health = useHealth(workspace)
  const refresh = useRefresh(workspace)
  const navigate = useNavigate()
  const [filter, setFilter] = useKept(
    `ruedi:${workspace}:health`,
    NO_FINDING_FILTER
  )
  const report = health.data
  const set = (change: Partial<typeof filter>) =>
    setFilter({ ...filter, ...change })
  const clear = () => setFilter(NO_FINDING_FILTER)
  const filtering = Object.values(filter).some((value) => value !== "")
  const rows = report ? filterFindings(report, filter) : []
  const rules = new Map(report?.rules.map((rule) => [rule.id, rule]))
  // Only the rules that found something can narrow the table.
  const found = report?.rules.filter((rule) =>
    report.findings.some((finding) => finding.rule === rule.id)
  )
  const selected = rows.some((finding) => finding.id === selectedId)

  return (
    <div className="grid gap-3 pt-4">
      <dl aria-label="Result of the check" className="grid grid-cols-3 gap-3">
        <Count
          label="Warnings"
          value={report?.warnings}
          colour={report?.warnings ? LOOK.warning.colour : undefined}
        />
        <Count
          label="Suggestions"
          value={report?.suggestions}
          colour={report?.suggestions ? LOOK.suggestion.colour : undefined}
        />
        <Count label="Elements checked" value={report?.elementsChecked} />
      </dl>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-3">
        <Input
          type="search"
          aria-label="Search findings"
          placeholder="Search findings…"
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
          className="w-48"
        />
        <Select
          aria-label="Filter by severity"
          value={filter.severity}
          onChange={(e) => set({ severity: e.target.value })}
          className="w-36"
        >
          <option value="">All severities</option>
          {SEVERITIES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.plural}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by rule"
          value={filter.rule}
          onChange={(e) => set({ rule: e.target.value })}
          className="w-44"
        >
          <option value="">All rules</option>
          {found?.map((rule) => (
            <option key={rule.id} value={rule.id}>
              {rule.title}
            </option>
          ))}
        </Select>
        {filtering ? (
          <Button variant="ghost" onClick={clear}>
            Clear filters
          </Button>
        ) : null}
        <div className="ml-auto">
          <Button
            variant="outline"
            disabled={health.isFetching}
            // The model is read again with it, so the two never disagree for long.
            onClick={() => void refresh()}
          >
            <RefreshCwIcon />
            Recheck model
          </Button>
        </div>
      </div>

      {health.isError ? (
        <p role="alert" className="text-sm text-destructive">
          The model could not be checked: {health.error.message}{" "}
          {report
            ? `What is shown is the check of ${timeOf(report.checkedAt)}, not the current state.`
            : "Nothing is known about its health until a check succeeds."}
        </p>
      ) : null}

      {!report ? (
        health.isError ? null : (
          <p className="py-6 text-sm text-muted-foreground">
            Checking the model…
          </p>
        )
      ) : report.findings.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          No findings: {plural(report.elementsChecked, "element")} checked, and
          nothing calls for advice.
        </p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          No finding matches the search and filters.{" "}
          <button
            type="button"
            className="underline underline-offset-3"
            onClick={clear}
          >
            Show all
          </button>
        </p>
      ) : (
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Severity</TableHead>
              <TableHead>Finding</TableHead>
              <TableHead>Affected</TableHead>
              <TableHead>View</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((finding) => {
              const current = finding.id === selectedId
              const to = inventoryHref("health", { finding: finding.id })
              return (
                <TableRow
                  key={finding.id}
                  data-state={current ? "selected" : undefined}
                  className="cursor-default"
                  onClick={() => navigate(to)}
                >
                  <TableCell className={current ? "font-semibold" : undefined}>
                    <SeverityLabel severity={finding.severity} />
                  </TableCell>
                  <TableCell className={current ? "font-semibold" : undefined}>
                    <Link
                      to={to}
                      aria-current={current ? "true" : undefined}
                      onClick={(event) => event.stopPropagation()}
                      className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      {rules.get(finding.rule)?.title ?? finding.rule}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {finding.subject}
                    {isStale(finding, model) ? (
                      <span className="block text-xs text-muted-foreground">
                        No longer in the model
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {finding.viewName ?? "—"}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      <p role="status" className="text-sm text-muted-foreground">
        {report && report.findings.length > 0
          ? `${filtering ? `${rows.length} of ` : ""}${plural(report.findings.length, "finding")}${filtering ? " shown" : ""}${selected ? " · 1 selected" : ""} · `
          : null}
        {health.isFetching
          ? "Checking…"
          : report && !health.isError
            ? `Checked at ${timeOf(report.checkedAt)}`
            : null}
      </p>
    </div>
  )
}

const heading =
  "text-xs font-semibold tracking-wider text-muted-foreground uppercase"

/**
 * The details of the finding the address selects: what it says, what it is about and where
 * to go to resolve it. Read-only: every change is made where the model or the view is edited.
 */
export function FindingDetails({ workspace }: { workspace: string }) {
  const { model, finding: id } = useModel(workspace)
  const health = useHealth(workspace)
  const refresh = useRefresh(workspace)

  const note = (text: string, more?: React.ReactNode) => (
    <div className="grid justify-items-start gap-3 p-4 text-sm text-muted-foreground">
      <p>{text}</p>
      {more}
    </div>
  )
  const recheck = (
    <Button
      variant="outline"
      disabled={health.isFetching}
      onClick={() => void refresh()}
    >
      <RefreshCwIcon />
      Recheck model
    </Button>
  )

  if (!id) {
    return note(
      "Select a finding to see what it is about and how to resolve it."
    )
  }
  if (!health.data) {
    return health.isError
      ? note("The model could not be checked.", recheck)
      : note("Checking the model…")
  }
  const finding = health.data.findings.find((f) => f.id === id)
  if (!finding) {
    return note(
      health.isFetching
        ? "Checking the model…"
        : "This finding is no longer reported: it was resolved, or what it was about is gone.",
      <Link
        to={inventoryHref("health")}
        className={buttonVariants({ variant: "outline" })}
      >
        Show all findings
      </Link>
    )
  }
  const rule = health.data.rules.find((r) => r.id === finding.rule)
  const stale = model ? isStale(finding, model) : false
  const target = targetOf(finding)

  return (
    <article aria-label="Validation finding" className="grid gap-4 p-4">
      <p className={heading}>Validation finding</p>
      <header className="grid gap-1">
        <p
          className={cn(
            heading,
            "flex items-center gap-1.5",
            LOOK[finding.severity].colour
          )}
        >
          <SeverityLabel severity={finding.severity} />
          {rule ? <span>· {rule.category}</span> : null}
        </p>
        <h2 className="text-lg font-semibold tracking-tight">
          {rule?.title ?? finding.rule}
        </h2>
      </header>
      <p className="text-sm">{finding.detail}</p>
      {rule ? (
        <p className="text-sm text-muted-foreground">{rule.about}</p>
      ) : null}

      {stale ? (
        <div role="status" className="grid justify-items-start gap-3 text-sm">
          <p>
            What this finding is about is no longer in the model: it was deleted
            after the check of {timeOf(health.data.checkedAt)}. Check again to
            see what is left.
          </p>
          {recheck}
        </div>
      ) : (
        <>
          {target ? (
            <Affected title={`Affected ${target.what}`}>
              <Link
                to={target.to}
                className="inline-flex items-center gap-1 rounded-sm text-sm text-primary hover:underline focus-visible:underline focus-visible:outline-none"
              >
                {finding.subject}
                <ArrowUpRightIcon aria-hidden className="size-3.5" />
              </Link>
            </Affected>
          ) : null}
          {finding.view ? (
            <Affected title="Affected view">
              <Contributed
                workspace={workspace}
                subject={FINDING_VIEW_SUBJECT}
                subjectId={finding.view}
                place="details"
              />
            </Affected>
          ) : null}
          <section className="grid gap-2">
            <h3 className={heading}>How to resolve</h3>
            {rule ? <p className="text-sm">{rule.resolution}</p> : null}
            <div className="flex flex-wrap gap-2 pt-1">
              {finding.view ? (
                <Contributed
                  workspace={workspace}
                  subject={FINDING_VIEW_SUBJECT}
                  subjectId={finding.view}
                  place="actions"
                />
              ) : target ? (
                <Link to={target.to} className={buttonVariants()}>
                  Open {target.what}
                </Link>
              ) : null}
            </div>
          </section>
        </>
      )}
      <p className="border-t pt-4 text-sm text-muted-foreground">
        This is advice about the quality of the description, not an error: the
        model is sound without it. Nothing is changed from here.
      </p>
    </article>
  )
}

function Affected({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="grid gap-1">
      <h3 className={heading}>{title}</h3>
      {children}
    </section>
  )
}
