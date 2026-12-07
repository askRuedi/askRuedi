import { useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRightIcon } from "lucide-react"

import type { Model, Relationship } from "@/api/types"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { labelsOf } from "./choices"
import {
  relationshipRows,
  sharedNames,
  type Direction,
  type RelationshipRow,
} from "./scope"
import { Select } from "./Select"

const DIRECTIONS: Record<Direction, string> = {
  incoming: "Incoming",
  outgoing: "Outgoing",
  internal: "Internal",
}

/**
 * A table of relationships with its search and its filters by direction and technology. It
 * shows the rows it is given, so the same table serves one scope and any other list. A click
 * on a row inspects the relationship, never one of its ends.
 */
export function RelationshipTable({
  model,
  rows: all,
  selectedId,
  inspectHref,
  action,
  children,
  none,
}: {
  model: Model
  /** Each relationship with where it stands to what the table is about. */
  rows: RelationshipRow[]
  selectedId: string | null
  inspectHref: (relationship: Relationship) => string
  /** Beside the filters: what creates a row. */
  action?: ReactNode
  /** Between the filters and the table: what the rows are the relationships of. */
  children?: ReactNode
  /** Said while there is no relationship at all. */
  none: string
}) {
  const [query, setQuery] = useState("")
  const [direction, setDirection] = useState<Direction | "">("")
  const [technology, setTechnology] = useState("")
  const navigate = useNavigate()

  const labels = labelsOf(model)
  const shared = sharedNames(model)
  const names = new Map(model.elements.map((e) => [e.id, e.name]))
  const directions = [...new Set(all.map((row) => row.direction))]
  const technologies = [
    ...new Set(all.flatMap((row) => row.relationship.technology ?? [])),
  ].sort()
  // A filter whose value no row has any more is not applied.
  const rows = relationshipRows(
    all,
    (id) => labels.get(id) ?? "",
    query,
    direction !== "" && directions.includes(direction) ? direction : "",
    technologies.includes(technology) ? technology : ""
  )
  const selected = rows.some((row) => row.relationship.id === selectedId)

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
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-56"
        />
        <Select
          aria-label="Filter by direction"
          value={direction}
          onChange={(e) => setDirection(e.target.value as Direction | "")}
          className="w-40"
        >
          <option value="">All directions</option>
          {directions.map((d) => (
            <option key={d} value={d}>
              {DIRECTIONS[d]}
            </option>
          ))}
        </Select>
        {technologies.length > 0 ? (
          <Select
            aria-label="Filter by technology"
            value={technologies.includes(technology) ? technology : ""}
            onChange={(e) => setTechnology(e.target.value)}
            className="w-44"
          >
            <option value="">All technologies</option>
            {technologies.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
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
                onClick={() => {
                  setQuery("")
                  setDirection("")
                  setTechnology("")
                }}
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
              <TableHead>Source</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Direction</span>
              </TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Technology</TableHead>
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
                  <TableCell title={DIRECTIONS[d]}>
                    <ArrowRightIcon
                      aria-label={`${DIRECTIONS[d]}: to`}
                      className="size-3.5 text-muted-foreground"
                    />
                  </TableCell>
                  <TableCell>{end(r.target)}</TableCell>
                  <TableCell className="whitespace-normal">
                    {r.description ?? "—"}
                  </TableCell>
                  <TableCell>{r.technology ?? "—"}</TableCell>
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
