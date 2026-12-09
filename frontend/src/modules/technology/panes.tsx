import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  CheckIcon,
  CircleOffIcon,
  LayersIcon,
  PlusIcon,
  type LucideIcon,
} from "lucide-react"

import type { Technology } from "@/api/types"
import { useKept } from "@/app/kept"
import { Select } from "@/app/Select"
import { SortableHead, type Sort } from "@/app/SortableHead"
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
import { onEnterOrSpace } from "@/lib/utils"
import type { PaneProps } from "@/shell/module"
import {
  CATEGORIES,
  labelIn,
  LIFECYCLES,
  matching,
  nameKey,
  RADARS,
} from "./catalogue"
import { useTechnologies } from "./queries"
import { StateChip } from "./TechnologyChip"
import { TechnologyForm } from "./TechnologyForm"
import { TechnologyIcon } from "./TechnologyIcon"

/**
 * The address of the catalogue: `?technology=<id>` selects one, `?new=technology` starts
 * one. It is read from the address, so a link can point at a technology.
 */
function useCatalogue(workspace: string) {
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const technologies = useTechnologies(workspace)
  const selectedId = search.get("technology")
  return {
    technologies,
    creating: search.get("new") === "technology",
    selectedId,
    selected: technologies.data?.find((t) => t.id === selectedId),
    select: (id: string) => navigate(`?technology=${encodeURIComponent(id)}`),
    clear: () => navigate("?"),
  }
}

/**
 * The left pane: the pages of the module, and nothing else. The catalogue is the one there
 * is so far; the overview, the radar and the usage analysis get their entries with their pages.
 */
export function TechnologyList() {
  return (
    <nav aria-label="Technologies" className="flex h-full flex-col p-3">
      <h2 className="px-2 pt-1 text-lg font-semibold tracking-tight">
        Technologies
      </h2>
      <h3 className="px-2 pt-4 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Workspaces
      </h3>
      <Link
        to="?"
        aria-current="page"
        className="flex items-center gap-2.5 rounded-md bg-primary/10 px-2 py-2 text-sm font-semibold text-primary"
      >
        <LayersIcon className="size-4" />
        Catalogue
      </Link>
    </nav>
  )
}

type SortKey = "name" | "category" | "lifecycle" | "radar" | "uses"
export type Filter = {
  query: string
  category: string
  lifecycle: string
  radar: string
  usage: "" | "used" | "unused"
}
const NO_FILTER: Filter = {
  query: "",
  category: "",
  lifecycle: "",
  radar: "",
  usage: "",
}

/** How many elements and relationships have it: each owner once. */
const usesOf = (t: Technology) => t.elements + t.relationships
const used = (t: Technology) => usesOf(t) > 0
const rank = <V,>(list: { value: V }[], value: V | null | undefined) => {
  const at = list.findIndex((entry) => entry.value === value)
  return at < 0 ? list.length : at
}

/** The rows of the catalogue's table: those the search and filters keep, in the asked order. */
export function catalogueRows(
  technologies: Technology[],
  filter: Filter,
  sort: Sort<SortKey> | null
): Technology[] {
  const rows = (
    filter.query.trim() ? matching(technologies, filter.query) : technologies
  ).filter(
    (t) =>
      (filter.category === "" || t.category === filter.category) &&
      (filter.lifecycle === "" || t.lifecycle === filter.lifecycle) &&
      (filter.radar === "" || t.radar === filter.radar) &&
      (filter.usage === "" || used(t) === (filter.usage === "used"))
  )
  if (!sort) return rows
  const valueOf = (t: Technology): string | number =>
    sort.key === "name"
      ? nameKey(t.name)
      : sort.key === "category"
        ? rank(CATEGORIES, t.category)
        : sort.key === "lifecycle"
          ? rank(LIFECYCLES, t.lifecycle)
          : sort.key === "radar"
            ? rank(RADARS, t.radar)
            : usesOf(t)
  // Equal values stay in the order of their names, whichever way the column goes.
  const way = sort.descending ? -1 : 1
  return [...rows].sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)]
    return x < y
      ? -way
      : x > y
        ? way
        : nameKey(a.name).localeCompare(nameKey(b.name))
  })
}

function Count({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value?: number
  icon: LucideIcon
  tone: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-4">
      <span
        aria-hidden
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${tone}`}
      >
        <Icon className="size-5" />
      </span>
      <div>
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{value ?? "—"}</dd>
      </div>
    </div>
  )
}

/** The middle pane: every technology of the workspace, used or not, to search, filter and sort. */
export function TechnologyMain({ workspace }: PaneProps) {
  const { technologies, selectedId, select } = useCatalogue(workspace)
  const [state, setState] = useKept<{
    filter: Filter
    sort: Sort<SortKey> | null
  }>(`ruedi:${workspace}:technologies`, { filter: NO_FILTER, sort: null })
  const all = technologies.data
  const filter = state.filter
  const set = (change: Partial<Filter>) =>
    setState({ ...state, filter: { ...filter, ...change } })
  const filtering = Object.values(filter).some((value) => value.trim() !== "")
  const clear = () => setState({ ...state, filter: NO_FILTER })
  const rows = all ? catalogueRows(all, filter, state.sort) : []
  const sortable = (column: SortKey, label: string) => (
    <SortableHead
      column={column}
      label={label}
      sort={state.sort}
      onSort={(sort) => setState({ ...state, sort })}
    />
  )
  const add = (
    <Link to="?new=technology" className={buttonVariants()}>
      <PlusIcon />
      Technology
    </Link>
  )

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-6 pt-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Technology catalogue
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage the technologies referenced by your architecture.
          </p>
        </div>
        {add}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        <dl className="mt-4 grid grid-cols-3 gap-3">
          <Count
            label="Technologies"
            value={all?.length}
            icon={LayersIcon}
            tone="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
          />
          <Count
            label="In use"
            value={all?.filter(used).length}
            icon={CheckIcon}
            tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          />
          <Count
            label="Unused"
            value={all?.filter((t) => !used(t)).length}
            icon={CircleOffIcon}
            tone="bg-muted text-muted-foreground"
          />
        </dl>

        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-3">
          <Input
            type="search"
            aria-label="Search technologies"
            placeholder="Search in catalogue…"
            value={filter.query}
            onChange={(e) => set({ query: e.target.value })}
            className="w-56"
          />
          <Select
            aria-label="Filter by category"
            value={filter.category}
            onChange={(e) => set({ category: e.target.value })}
            className="w-44"
          >
            <option value="">Category: All</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by lifecycle"
            value={filter.lifecycle}
            onChange={(e) => set({ lifecycle: e.target.value })}
            className="w-36"
          >
            <option value="">Lifecycle: All</option>
            {LIFECYCLES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by radar recommendation"
            value={filter.radar}
            onChange={(e) => set({ radar: e.target.value })}
            className="w-36"
          >
            <option value="">Radar: All</option>
            {RADARS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by usage"
            value={filter.usage}
            onChange={(e) => set({ usage: e.target.value as Filter["usage"] })}
            className="w-32"
          >
            <option value="">Usage: All</option>
            <option value="used">In use</option>
            <option value="unused">Unused</option>
          </Select>
          {filtering ? (
            <Button variant="ghost" onClick={clear}>
              Clear filters
            </Button>
          ) : null}
        </div>

        {technologies.isError ? (
          <p role="alert" className="text-sm text-destructive">
            The catalogue could not be loaded: {technologies.error.message}
          </p>
        ) : !all ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : all.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="text-sm text-muted-foreground">
              This workspace has no technologies yet. Add one here, or name one
              on an element or a relationship.
            </p>
            <div className="mt-3">{add}</div>
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No technology matches.{" "}
            <button
              type="button"
              onClick={clear}
              className="text-primary hover:underline"
            >
              Show all
            </button>
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {sortable("name", "Technology")}
                {sortable("category", "Category")}
                {sortable("lifecycle", "Lifecycle")}
                {sortable("radar", "Radar")}
                {sortable("uses", "Uses")}
                <TableHead className="sr-only">Selected</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => {
                const current = t.id === selectedId
                return (
                  <TableRow
                    key={t.id}
                    tabIndex={0}
                    aria-selected={current}
                    data-state={current ? "selected" : undefined}
                    onClick={() => select(t.id)}
                    onKeyDown={onEnterOrSpace(() => select(t.id))}
                    className="cursor-pointer outline-none focus-visible:bg-muted/50"
                  >
                    <TableCell className="whitespace-normal">
                      <span className="flex items-center gap-2.5">
                        <TechnologyIcon technology={t} className="size-8" />
                        <span className="min-w-0">
                          <span className="block font-medium">{t.name}</span>
                          {t.description ? (
                            <span className="line-clamp-1 text-xs text-muted-foreground">
                              {t.description}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      {labelIn(CATEGORIES, t.category) ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StateChip value={t.lifecycle} />
                    </TableCell>
                    <TableCell>
                      <StateChip value={t.radar} />
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <span className="block font-semibold">{usesOf(t)}</span>
                      <span
                        className="block text-xs text-muted-foreground"
                        title={`${t.elements} elements, ${t.relationships} relationships`}
                      >
                        {t.elements} E / {t.relationships} R
                      </span>
                    </TableCell>
                    <TableCell className="sr-only">
                      {current ? "Selected" : ""}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        {all && all.length > 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {rows.length === all.length
              ? `${all.length} ${all.length === 1 ? "technology" : "technologies"}`
              : `${rows.length} of ${all.length} technologies shown`}{" "}
            · Uses are the elements (E) and relationships (R) that have it, each
            once
          </p>
        ) : null}
      </div>
    </div>
  )
}

/** The right pane: the selected technology's form, a new one's, or what to do. */
export function TechnologyDetails({ workspace }: PaneProps) {
  const { technologies, creating, selected, selectedId, select, clear } =
    useCatalogue(workspace)
  if (creating) {
    return (
      <TechnologyForm
        key="new"
        workspace={workspace}
        onCreated={(created) => select(created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  if (selected) {
    return (
      <TechnologyForm
        // The usage figures are the catalogue's; the fields start again only for another technology.
        key={selected.id}
        workspace={workspace}
        technology={selected}
        onCreated={(created) => select(created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  return (
    <p className="p-4 text-sm text-muted-foreground">
      {technologies.isPending
        ? "Loading…"
        : selectedId
          ? "This technology is no longer in the catalogue. It may have been deleted."
          : "Pick a technology to see and change its details, or add one with the + Technology button."}
    </p>
  )
}
