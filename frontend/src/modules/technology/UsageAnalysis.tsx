import { Fragment, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { BoxIcon, CheckIcon, ChevronDownIcon, Link2Icon } from "lucide-react"

import { useKept } from "@/app/kept"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useHrefOf } from "@/shell/ModulesContext"
import type { PaneProps } from "@/shell/module"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  CATEGORIES,
  detailHref,
  LIFECYCLES,
  matching,
  RADARS,
  toggled,
} from "./catalogue"
import { byId, Count, PageHeader, useUsageData } from "./parts"
import { TechnologyIcon } from "./TechnologyIcon"
import {
  assignments,
  kindLabel,
  matrix,
  NO_MATRIX_FILTER,
  pairs,
  portfolio,
  systemsIn,
  type MatrixFilter,
  type Owner,
} from "./usage"

const TYPES = [
  { value: "element", label: "Elements" },
  { value: "relationship", label: "Relationships" },
] as const
const SHAPES = [
  { value: "matrix", label: "Matrix" },
  { value: "list", label: "List" },
] as const

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

/**
 * Who has what: elements, or relationships, as rows and technologies as columns, from
 * direct assignments only. A relationship is a row of its own, named by its two ends;
 * nothing is taken from what the ends have. Every tick leads to its owner in the model.
 */
export function UsageAnalysis({ workspace }: PaneProps) {
  const { data, waiting } = useUsageData(workspace)
  const hrefOf = useHrefOf(workspace)
  const [state, setState] = useKept<{
    filter: MatrixFilter
    shape: "matrix" | "list"
  }>(`ruedi:${workspace}:technology-usage`, {
    filter: NO_MATRIX_FILTER,
    shape: "matrix",
  })
  const [columnQuery, setColumnQuery] = useState("")
  if (!data) return waiting

  const filter = state.filter
  const set = (change: Partial<MatrixFilter>) =>
    setState({ ...state, filter: { ...filter, ...change } })
  const m = matrix(data.owners, data.technologies, filter)
  const known = byId(data.technologies)
  const what = filter.type === "element" ? "element" : "relationship"
  const kinds = [
    ...new Set(
      data.owners.filter((o) => o.type === "element").map((o) => o.kind)
    ),
  ]
  const totals = portfolio(data.technologies)
  const top = pairs(data.owners).slice(0, 5)
  const filtering =
    JSON.stringify({ ...filter, type: "" }) !==
    JSON.stringify({ ...NO_MATRIX_FILTER, type: "" })
  const shownIds = m.columns.map((t) => t.id)
  const toggleColumn = (id: string) => set({ columns: toggled(shownIds, id) })
  /** A link to the owner in the model. `label` is for a link without words of its own: a tick. */
  const ownerLink = (owner: Owner, children: ReactNode, label?: string) => {
    const href = hrefOf(owner.type, owner.id)
    return href ? (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              to={href}
              aria-label={label}
              className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          }
        >
          {children}
        </TooltipTrigger>
        <TooltipContent>{label ?? "Open in the model"}</TooltipContent>
      </Tooltip>
    ) : (
      children
    )
  }
  const choice = (
    label: string,
    key: "system" | "kind" | "category" | "lifecycle" | "radar",
    options: { value: string; label: string }[],
    width: string
  ) => {
    const items = [{ value: "", label: `${label}: All` }, ...options]
    return (
      <Select
        items={items}
        value={filter[key]}
        onValueChange={(value) =>
          // Other technologies are offered then: the chosen columns start again.
          set({
            [key]: value ?? "",
            ...(key === "system" || key === "kind" ? {} : { columns: null }),
          } as Partial<MatrixFilter>)
        }
      >
        <SelectTrigger
          aria-label={`Filter by ${label.toLowerCase()}`}
          className={width}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }
  const lines = assignments(m.rows, m.columns)
  const groupName = (group: (typeof m.groups)[number]) =>
    group.system?.name ?? "In no software system"

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Technology usage analysis"
        hint="Direct assignments across the architecture: who has which technology."
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        <div className="flex flex-wrap items-center gap-2 py-3">
          {choice(
            "System",
            "system",
            systemsIn(data.owners).map((s) => ({ value: s.id, label: s.name })),
            "w-48"
          )}
          {filter.type === "element"
            ? choice(
                "Kind",
                "kind",
                kinds.map((k) => ({ value: k, label: kindLabel(k) })),
                "w-44"
              )
            : null}
          {choice("Category", "category", CATEGORIES, "w-44")}
          {choice("Lifecycle", "lifecycle", LIFECYCLES, "w-36")}
          {choice("Radar", "radar", RADARS, "w-36")}
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>
              Technologies: {m.columns.length} selected
              <ChevronDownIcon data-icon="inline-end" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-2">
              <Input
                type="search"
                aria-label="Search technologies to show as columns"
                placeholder="Search technologies…"
                value={columnQuery}
                onChange={(e) => setColumnQuery(e.target.value)}
              />
              <ul className="mt-2 max-h-64 overflow-y-auto">
                {(columnQuery.trim()
                  ? matching(m.offered, columnQuery)
                  : m.offered
                ).map((t) => (
                  <li key={t.id}>
                    <Label className="cursor-pointer rounded-sm px-1 py-1 font-normal hover:bg-muted/50">
                      <Checkbox
                        checked={shownIds.includes(t.id)}
                        onCheckedChange={() => toggleColumn(t.id)}
                      />
                      <TechnologyIcon technology={t} className="size-5" />
                      <span className="min-w-0 flex-1 truncate">{t.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {m.columnTotal(t.id)}
                      </span>
                    </Label>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex justify-between border-t pt-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => set({ columns: m.offered.map((t) => t.id) })}
                >
                  All {m.offered.length}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={filter.columns === null}
                  onClick={() => set({ columns: null })}
                >
                  Most used
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <Input
            type="search"
            aria-label={`Find ${what}s or technologies`}
            placeholder={`Find ${what}s or technologies…`}
            value={filter.query}
            onChange={(e) => set({ query: e.target.value })}
            className="w-64"
          />
          {filtering ? (
            <Button
              variant="ghost"
              onClick={() =>
                setState({
                  ...state,
                  filter: { ...NO_MATRIX_FILTER, type: filter.type },
                })
              }
            >
              Clear filters
            </Button>
          ) : null}
        </div>

        <div className="flex items-end justify-between border-b">
          <Tabs
            value={filter.type}
            onValueChange={(type) => set({ type, kind: "", columns: null })}
          >
            <TabsList variant="line" aria-label="What the rows are">
              {TYPES.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Tabs
            value={state.shape}
            onValueChange={(shape) => setState({ ...state, shape })}
          >
            <TabsList variant="line" aria-label="How usage is shown">
              {SHAPES.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {m.rows.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            {filtering
              ? `No ${what} matches the filters.`
              : `This workspace has no ${what}s yet.`}
          </p>
        ) : m.columns.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            {m.offered.length === 0
              ? "No technology matches the filters."
              : `None of these ${plural(m.rows.length, what)} has a technology${filter.columns ? " among the chosen columns" : ""}. Choose columns with “Technologies”.`}
          </p>
        ) : state.shape === "matrix" ? (
          <div className="mt-4 overflow-x-auto rounded-lg border">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">
                Which {what} has which technology directly
              </caption>
              <thead>
                <tr className="bg-muted/50">
                  <th scope="col" className="px-3 py-2 text-left font-semibold">
                    {filter.type === "element" ? "Element" : "Source → target"}
                  </th>
                  {m.columns.map((t) => (
                    <th
                      key={t.id}
                      scope="col"
                      className="px-2 py-2 font-semibold"
                    >
                      <Link
                        to={detailHref(workspace, t.id, "usage")}
                        className="flex flex-col items-center gap-1 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <TechnologyIcon technology={t} />
                        <span className="max-w-24 truncate">{t.name}</span>
                      </Link>
                    </th>
                  ))}
                  <th scope="col" className="bg-muted px-3 py-2 font-semibold">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {m.groups.map((group) => (
                  <Fragment key={group.system?.id ?? "none"}>
                    {filter.system === "" ? (
                      <tr className="border-t bg-muted/30">
                        <th
                          scope="rowgroup"
                          colSpan={m.columns.length + 2}
                          className="px-3 py-1.5 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                        >
                          {groupName(group)} · {plural(group.rows.length, what)}
                        </th>
                      </tr>
                    ) : null}
                    {group.rows.map((owner) => (
                      <tr key={owner.id} className="border-t">
                        <th
                          scope="row"
                          className="px-3 py-2 text-left font-normal"
                        >
                          {ownerLink(owner, owner.name)}
                          {filter.type === "relationship" && owner.path ? (
                            <span className="block text-xs text-muted-foreground">
                              {owner.path}
                            </span>
                          ) : null}
                        </th>
                        {m.columns.map((t) => {
                          const at = owner.technologies.indexOf(t.id)
                          return at < 0 ? (
                            <td
                              key={t.id}
                              className="px-2 py-2 text-center text-muted-foreground/50"
                            >
                              <span aria-hidden>—</span>
                              <span className="sr-only">no</span>
                            </td>
                          ) : (
                            <td
                              key={t.id}
                              className="bg-emerald-50 px-2 py-2 text-center dark:bg-emerald-950/50"
                            >
                              {ownerLink(
                                owner,
                                <CheckIcon className="inline size-4 text-emerald-700 dark:text-emerald-400" />,
                                `${owner.name} has ${t.name}, position ${at + 1} of ${owner.technologies.length}. Open in the model`
                              )}
                            </td>
                          )
                        })}
                        <td className="bg-muted/50 px-3 py-2 text-center font-semibold tabular-nums">
                          {m.rowTotal(owner)}
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t bg-muted/50 font-semibold">
                  <th scope="row" className="px-3 py-2 text-left">
                    Visible assignments
                  </th>
                  {m.columns.map((t) => (
                    <td
                      key={t.id}
                      className="px-2 py-2 text-center tabular-nums"
                    >
                      {m.columnTotal(t.id)}
                    </td>
                  ))}
                  <td className="bg-muted px-3 py-2 text-center tabular-nums">
                    {m.total}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : lines.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No direct assignment in view.
          </p>
        ) : (
          <Table className="mt-4">
            <TableHeader>
              <TableRow>
                <TableHead>
                  {filter.type === "element" ? "Element" : "Source → target"}
                </TableHead>
                <TableHead>
                  {filter.type === "element" ? "Kind" : "Description"}
                </TableHead>
                <TableHead>System</TableHead>
                <TableHead>Technology</TableHead>
                <TableHead>Position</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map(({ owner, technology, position }) => (
                <TableRow key={`${owner.id} ${technology.id}`}>
                  <TableCell className="font-medium whitespace-normal">
                    {ownerLink(owner, owner.name)}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {filter.type === "element"
                      ? kindLabel(owner.kind)
                      : (owner.path ?? "—")}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {owner.systems.map((s) => s.name).join(", ") || "—"}
                  </TableCell>
                  <TableCell>
                    <Link
                      to={detailHref(workspace, technology.id, "usage")}
                      className="flex items-center gap-2 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <TechnologyIcon
                        technology={technology}
                        className="size-5"
                      />
                      {technology.name}
                    </Link>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {position} of {owner.technologies.length}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {m.rows.length > 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {plural(m.rows.length, what)} · {m.columns.length} of{" "}
            {data.technologies.length} technologies shown · totals count the
            visible columns, each assignment once
            {m.shared > 0
              ? ` · ${plural(m.shared, "relationship")} between two systems ${m.shared === 1 ? "stands" : "stand"} under both, so the groups add up to more than the total`
              : ""}
          </p>
        ) : null}

        <div className="mt-6 grid gap-4 xl:grid-cols-2">
          <Card role="region" aria-label="Top co-assigned pairs">
            <CardHeader>
              <CardTitle>
                <h2>Top co-assigned pairs</h2>
              </CardTitle>
              <CardDescription>
                Two technologies on the same element or relationship, in the
                whole workspace. Side by side; not a dependency.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {top.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nothing has two technologies yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pair</TableHead>
                      <TableHead>Shared owners</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {top.map((pair) => (
                      <TableRow key={`${pair.a} ${pair.b}`}>
                        <TableCell>
                          {[pair.a, pair.b]
                            .map((id) => known.get(id)?.name ?? "?")
                            .sort((a, b) => a.localeCompare(b))
                            .join(" + ")}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {pair.shared}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <Card role="region" aria-label="Direct assignment totals">
            <CardHeader>
              <CardTitle>
                <h2>Direct assignment totals</h2>
              </CardTitle>
              <CardDescription>
                The whole workspace, whatever the filters above
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-3">
                <Count
                  label="On elements"
                  value={totals.elementAssignments}
                  icon={BoxIcon}
                />
                <Count
                  label="On relationships"
                  value={totals.relationshipAssignments}
                  icon={Link2Icon}
                />
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
