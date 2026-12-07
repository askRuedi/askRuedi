import { useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowRightIcon,
  ChevronsUpDownIcon,
} from "lucide-react"

import type { Element, Model } from "@/api/types"
import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { paletteRowOf } from "./c4Colour"
import { labelsOf } from "./choices"
import { elementIcon } from "./kinds"
import { PaletteTile } from "./PaletteTile"
import {
  elementRows,
  linkCounts,
  typeLabelOf,
  type Sort,
  type SortKey,
} from "./scope"
import { Select } from "./Select"

/**
 * A table of elements with its search, its filter by type and its sorting. It shows the
 * elements it is given, so the same table serves one scope's children and any other list.
 * A click on a row inspects the element; a double click, or its Open button, opens it.
 */
export function ElementTable({
  model,
  elements,
  what,
  selectedId,
  inspectHref,
  openHref,
  showParent = false,
  action,
  empty,
}: {
  model: Model
  elements: Element[]
  /** What the rows are, in the plural and in lower case: "containers". */
  what: string
  selectedId: string | null
  /** Where a row leads when it is picked: the element inspected, the list unchanged. */
  inspectHref: (element: Element) => string
  /** Where a row leads when it is opened. */
  openHref: (element: Element) => string
  /** A column saying where each element sits, for a list across the model. */
  showParent?: boolean
  /** Beside the search: what creates a row. */
  action?: ReactNode
  /** Shown instead of the table while there is no element at all. */
  empty: ReactNode
}) {
  const [query, setQuery] = useState("")
  const [type, setType] = useState("")
  const [sort, setSort] = useState<Sort | null>(null)
  const navigate = useNavigate()

  const types = [...new Set(elements.map(typeLabelOf))].sort()
  // A type no element has any more is not filtered by.
  const rows = elementRows(
    elements,
    query,
    types.includes(type) ? type : "",
    sort
  )
  const links = linkCounts(model)
  const labels = showParent ? labelsOf(model) : null
  const selected = rows.some((e) => e.id === selectedId)

  const sortable = (key: SortKey, label: string) => {
    const active = sort?.key === key
    const Icon = !active
      ? ChevronsUpDownIcon
      : sort.descending
        ? ArrowDownIcon
        : ArrowUpIcon
    return (
      <TableHead
        aria-sort={
          active ? (sort.descending ? "descending" : "ascending") : undefined
        }
      >
        <button
          type="button"
          onClick={() =>
            // Ascending, descending, then the model's own order again.
            setSort(
              !active
                ? { key, descending: false }
                : sort.descending
                  ? null
                  : { key, descending: true }
            )
          }
          className="flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {label}
          <Icon className="size-3 text-muted-foreground" />
        </button>
      </TableHead>
    )
  }

  return (
    <div className="grid gap-3">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-3">
        <Input
          type="search"
          aria-label={`Search ${what}`}
          placeholder={`Search ${what}…`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-56"
        />
        {types.length > 1 ? (
          <Select
            aria-label="Filter by type"
            value={types.includes(type) ? type : ""}
            onChange={(e) => setType(e.target.value)}
            className="w-44"
          >
            <option value="">All types</option>
            {types.map((label) => (
              <option key={label}>{label}</option>
            ))}
          </Select>
        ) : null}
        <div className="ml-auto flex gap-2">{action}</div>
      </div>
      {elements.length === 0 ? (
        empty
      ) : rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          No {what} match the search and filter.{" "}
          <button
            type="button"
            className="underline underline-offset-3"
            onClick={() => {
              setQuery("")
              setType("")
            }}
          >
            Show all
          </button>
        </p>
      ) : (
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {sortable("name", "Name")}
              <TableHead>Type</TableHead>
              {sortable("technology", "Technology")}
              {showParent ? <TableHead>Inside</TableHead> : null}
              <TableHead
                className="text-right"
                title="Relationships that start or end here"
              >
                Links
              </TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Open</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((element) => {
              const current = element.id === selectedId
              const parent = labels?.get(element.id)?.split(" / ").slice(0, -1)
              return (
                <TableRow
                  key={element.id}
                  data-state={current ? "selected" : undefined}
                  className="cursor-default"
                  onClick={() => navigate(inspectHref(element))}
                  onDoubleClick={() => navigate(openHref(element))}
                >
                  <TableCell className={current ? "font-semibold" : undefined}>
                    <Link
                      to={inspectHref(element)}
                      aria-current={current ? "true" : undefined}
                      // The row's own click does the same; the link is for the keyboard.
                      onClick={(event) => event.stopPropagation()}
                      className="flex items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <PaletteTile
                        row={paletteRowOf(model, element)}
                        icon={elementIcon(element.kind, element.containerType)}
                      />
                      {element.name}
                    </Link>
                  </TableCell>
                  <TableCell>{typeLabelOf(element)}</TableCell>
                  <TableCell>{element.technology ?? "—"}</TableCell>
                  {showParent ? (
                    <TableCell>{parent?.join(" / ") || "—"}</TableCell>
                  ) : null}
                  <TableCell className="text-right tabular-nums">
                    {links.get(element.id) ?? 0}
                  </TableCell>
                  <TableCell>
                    <Link
                      to={openHref(element)}
                      aria-label={`Open ${element.name}`}
                      title="Open"
                      onClick={(event) => event.stopPropagation()}
                      className={buttonVariants({
                        variant: "ghost",
                        size: "icon-xs",
                      })}
                    >
                      <ArrowRightIcon />
                    </Link>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      {elements.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {rows.length === elements.length
            ? `${elements.length} ${what}`
            : `${rows.length} of ${elements.length} ${what}`}
          {selected ? " · 1 selected" : ""}
        </p>
      ) : null}
    </div>
  )
}
