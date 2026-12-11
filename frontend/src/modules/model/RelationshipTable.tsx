import { type ReactNode } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { technologiesOf } from "../technology/catalogue"
import { TechnologyNames } from "../technology/TechnologyNames"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRightIcon } from "lucide-react"

import type { Element, Model, Relationship } from "@/api/types"
import { useKept } from "@/app/kept"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ancestorsOf, labelsOf } from "./choices"
import { ElementPicker } from "./ElementPicker"
import {
  NO_RELATIONSHIP_FILTER,
  relationshipRows,
  sharedNames,
  type Direction,
  type RelationshipFilter,
  type RelationshipRow,
  type RelationshipSortKey,
  type Sort,
} from "./scope"
import { SortableHead } from "./SortableHead"

const NOTHING = {
  filter: NO_RELATIONSHIP_FILTER,
  sort: null as Sort<RelationshipSortKey> | null,
}

const DIRECTIONS: Record<Direction, string> = {
  incoming: "Incoming",
  outgoing: "Outgoing",
  internal: "Internal",
}

/**
 * A table of relationships with its search, its filters and its sorting. It shows the rows
 * it is given, so the same table serves one scope and any other list: rows that say where
 * they stand to a scope are filtered by that direction, rows that do not by their source
 * and target. A click on a row inspects the relationship, never one of its ends.
 */
export function RelationshipTable({
  model,
  rows: all,
  selectedId,
  inspectHref,
  ends: global = false,
  stateKey,
  action,
  children,
  none,
}: {
  model: Model
  /** Each relationship with where it stands to what the table is about. */
  rows: RelationshipRow[]
  selectedId: string | null
  inspectHref: (relationship: Relationship) => string
  /** The rows are about no scope: they are filtered by source and target, not by a direction. */
  ends?: boolean
  /** With it, search, filters and sorting are still there when one comes back to the table. */
  stateKey?: string
  /** Beside the filters: what creates a row. */
  action?: ReactNode
  /** Between the filters and the table: what the rows are the relationships of. */
  children?: ReactNode
  /** Said while there is no relationship at all. */
  none: string
}) {
  const [state, setState] = useKept(stateKey, NOTHING)
  const navigate = useNavigate()

  const labels = labelsOf(model)
  const shared = sharedNames(model)
  const names = new Map(model.elements.map((e) => [e.id, e.name]))
  const directions = [...new Set(all.flatMap((row) => row.direction ?? []))]
  const endsOn = (side: "source" | "target") => {
    const ids = new Set(all.map((row) => row.relationship[side]))
    return model.elements.filter((e) => ids.has(e.id))
  }
  const sources = endsOn("source")
  const targets = endsOn("target")
  const technologies = technologiesOf(all.map((row) => row.relationship))
  // A filter whose value no row has any more is not applied.
  const picked = (id: string) => model.elements.some((e) => e.id === id)
  const filter: RelationshipFilter = {
    query: state.filter.query,
    direction:
      state.filter.direction !== "" &&
      directions.includes(state.filter.direction)
        ? state.filter.direction
        : "",
    source: global && picked(state.filter.source) ? state.filter.source : "",
    target: global && picked(state.filter.target) ? state.filter.target : "",
    technology: technologies.some((t) => t.id === state.filter.technology)
      ? state.filter.technology
      : "",
  }
  const set = (change: Partial<RelationshipFilter>) =>
    setState({ ...state, filter: { ...filter, ...change } })
  const filtering = Object.values(filter).some((value) => value.trim() !== "")
  const clear = () => setState({ ...state, filter: NO_RELATIONSHIP_FILTER })
  const sort = state.sort
  const rows = relationshipRows(
    model,
    all,
    (id) => labels.get(id) ?? "",
    filter,
    sort
  )
  const sortable = (column: RelationshipSortKey, label: string) => (
    <SortableHead
      column={column}
      label={label}
      sort={sort}
      onSort={(next) => setState({ ...state, sort: next })}
    />
  )
  const selected = rows.some((row) => row.relationship.id === selectedId)
  const directionItems: { value: Direction | ""; label: string }[] = [
    { value: "", label: "All directions" },
    ...directions.map((d) => ({ value: d, label: DIRECTIONS[d] })),
  ]
  const technologyItems = [
    { value: "", label: "All technologies" },
    ...technologies.map((t) => ({ value: t.id, label: t.name })),
  ]

  /** An end by its name; one that shares its name with another element also says where it sits. */
  const end = (id: string) => {
    const name = names.get(id) ?? "Deleted element"
    const path = labels.get(id)?.split(" / ").slice(0, -1).join(" / ")
    return (
      <>
        {name}
        {shared.has(name) && path ? (
          <span className="block text-xs font-normal text-muted-foreground">
            {path}
          </span>
        ) : null}
      </>
    )
  }

  return (
    <div className="grid gap-3">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-3">
        <Input
          type="search"
          aria-label="Search relationships"
          placeholder="Search relationships…"
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
          className="w-56"
        />
        {global ? (
          // An element stands for itself and for everything inside it.
          <>
            <Tooltip>
              <TooltipTrigger render={<span />}>
                <ElementPicker
                  aria-label="Filter by source"
                  labels={labels}
                  candidates={withAncestors(model, sources)}
                  value={filter.source}
                  onChange={(source) => set({ source })}
                  placeholder="Any source"
                  clearLabel="Any source"
                  className="w-44"
                />
              </TooltipTrigger>
              <TooltipContent>
                Relationships that start at this element or inside it
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger render={<span />}>
                <ElementPicker
                  aria-label="Filter by target"
                  labels={labels}
                  candidates={withAncestors(model, targets)}
                  value={filter.target}
                  onChange={(target) => set({ target })}
                  placeholder="Any target"
                  clearLabel="Any target"
                  className="w-44"
                />
              </TooltipTrigger>
              <TooltipContent>
                Relationships that end at this element or inside it
              </TooltipContent>
            </Tooltip>
          </>
        ) : (
          <Select
            items={directionItems}
            value={filter.direction}
            onValueChange={(direction) => set({ direction: direction ?? "" })}
          >
            <SelectTrigger aria-label="Filter by direction" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {directionItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {technologies.length > 0 ? (
          <Select
            items={technologyItems}
            value={filter.technology}
            onValueChange={(technology) =>
              set({ technology: technology ?? "" })
            }
          >
            <SelectTrigger aria-label="Filter by technology" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {technologyItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {filtering ? (
          <Button variant="ghost" onClick={clear}>
            Clear filters
          </Button>
        ) : null}
        <div className="ml-auto flex gap-2">{action}</div>
      </div>
      {children}
      {rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          {all.length === 0 ? (
            none
          ) : (
            <>
              No relationship matches the search and filters.{" "}
              <button
                type="button"
                className="underline underline-offset-3"
                onClick={clear}
              >
                Show all
              </button>
            </>
          )}
        </p>
      ) : (
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {sortable("source", "Source")}
              <TableHead className="w-0">
                <span className="sr-only">Direction</span>
              </TableHead>
              {sortable("target", "Target")}
              {sortable("description", "Description")}
              {sortable("technology", "Technologies")}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ relationship: r, direction: d }) => {
              const current = r.id === selectedId
              return (
                <TableRow
                  key={r.id}
                  data-state={current ? "selected" : undefined}
                  className="cursor-default"
                  onClick={() => navigate(inspectHref(r))}
                >
                  <TableCell className={current ? "font-semibold" : undefined}>
                    <Link
                      to={inspectHref(r)}
                      aria-current={current ? "true" : undefined}
                      onClick={(event) => event.stopPropagation()}
                      className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      {end(r.source)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {d ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <ArrowRightIcon
                              aria-label={`${DIRECTIONS[d]}: to`}
                              className="size-3.5 text-muted-foreground"
                            />
                          }
                        />
                        <TooltipContent>{DIRECTIONS[d]}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <ArrowRightIcon
                        aria-label="to"
                        className="size-3.5 text-muted-foreground"
                      />
                    )}
                  </TableCell>
                  <TableCell>{end(r.target)}</TableCell>
                  <TableCell className="whitespace-normal">
                    {r.description ?? "—"}
                  </TableCell>
                  <TableCell>
                    <TechnologyNames owner={r} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      {all.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {rows.length === all.length
            ? `${all.length} ${all.length === 1 ? "relationship" : "relationships"}`
            : `${rows.length} of ${all.length} relationships`}
          {selected ? " · 1 selected" : ""}
        </p>
      ) : null}
    </div>
  )
}

/** The elements with everything they sit inside, so that a filter can name a whole system. */
function withAncestors(model: Model, elements: Element[]): Element[] {
  const ids = new Set(
    elements.flatMap((e) => [e.id, ...ancestorsOf(model, e.id)])
  )
  return model.elements.filter((e) => ids.has(e.id))
}
