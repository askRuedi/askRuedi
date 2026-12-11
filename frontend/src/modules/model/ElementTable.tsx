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

import type { Element, Model } from "@/api/types"
import { useKept } from "@/app/kept"
import { Button, buttonVariants } from "@/components/ui/button"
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
import { paletteRowOf, tintOf } from "./c4Colour"
import { labelsOf } from "./choices"
import { ElementPicker } from "./ElementPicker"
import { containerTypeInfo, elementIcon, kindInfo, KINDS } from "./kinds"
import { PaletteTile } from "./PaletteTile"
import {
  elementRows,
  linkCounts,
  NO_ELEMENT_FILTER,
  typeLabelOf,
  type ElementFilter,
  type ElementSortKey,
  type Sort,
} from "./scope"
import { SortableHead } from "./SortableHead"

const EXTERNAL_ITEMS: { value: ElementFilter["external"]; label: string }[] = [
  { value: "", label: "Internal and external" },
  { value: "internal", label: "Internal" },
  { value: "external", label: "External" },
]

const NOTHING = {
  filter: NO_ELEMENT_FILTER,
  sort: null as Sort<ElementSortKey> | null,
}

/**
 * A table of elements with its search, its filters and its sorting. It shows the elements
 * it is given, so the same table serves one scope's children and, as an `inventory`, a list
 * across the model: that one says of each element what kind it is and where it sits, and
 * filters by those. A click on a row inspects the element; a double click, or its Open
 * button, opens it.
 */
export function ElementTable({
  model,
  elements,
  what,
  selectedId,
  inspectHref,
  openHref,
  inventory = false,
  stateKey,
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
  /** The elements are of several kinds and parents: columns and filters for kind, parent, technology and external. */
  inventory?: boolean
  /** With it, search, filters and sorting are still there when one comes back to the table. */
  stateKey?: string
  /** Beside the search: what creates a row. */
  action?: ReactNode
  /** Shown instead of the table while there is no element at all. */
  empty: ReactNode
}) {
  const [state, setState] = useKept(stateKey, NOTHING)
  const navigate = useNavigate()

  const labels = inventory ? labelsOf(model) : null
  const environments = new Map(
    model.deploymentEnvironments.map((env) => [env.id, env.name])
  )
  // Where an element sits: inside its parent, or, at the top of a deployment, in its environment.
  const parentPathOf = (e: Element) =>
    (e.parent
      ? labels?.get(e.parent)
      : environments.get(e.environment ?? "")) ?? ""
  const types = [...new Set(elements.map(typeLabelOf))].sort((a, b) =>
    a.localeCompare(b)
  )
  const kinds = KINDS.filter((k) => elements.some((e) => e.kind === k.kind))
  const parentIds = new Set(elements.map((e) => e.parent))
  const parents = model.elements.filter((e) => parentIds.has(e.id))
  const technologies = technologiesOf(elements)
  // A value no element has any more is not filtered by; one of the other mode neither.
  const kept = (value: string, among: string[], use = true) =>
    use && among.includes(value) ? value : ""
  const filter: ElementFilter = {
    query: state.filter.query,
    type: kept(state.filter.type, types, !inventory),
    kind: kept(
      state.filter.kind,
      kinds.map((k) => k.kind),
      inventory
    ),
    parent: kept(
      state.filter.parent,
      parents.map((e) => e.id),
      inventory
    ),
    external: inventory ? state.filter.external : "",
    technology: kept(
      state.filter.technology,
      technologies.map((t) => t.id),
      inventory
    ),
  }
  const set = (change: Partial<ElementFilter>) =>
    setState({ ...state, filter: { ...filter, ...change } })
  const filtering = Object.values(filter).some((value) => value.trim() !== "")
  const clear = () => setState({ ...state, filter: NO_ELEMENT_FILTER })
  const sort = state.sort
  const rows = elementRows(elements, filter, sort, parentPathOf)
  const links = linkCounts(model)
  const selected = rows.some((e) => e.id === selectedId)

  const sortable = (column: ElementSortKey, label: string) => (
    <SortableHead
      column={column}
      label={label}
      sort={sort}
      onSort={(next) => setState({ ...state, sort: next })}
    />
  )

  const kindItems = [
    { value: "", label: "All kinds" },
    ...kinds.map((k) => ({ value: k.kind as string, label: k.plural })),
  ]
  const technologyItems = [
    { value: "", label: "All technologies" },
    ...technologies.map((t) => ({ value: t.id, label: t.name })),
  ]
  const typeItems = [
    { value: "", label: "All types" },
    ...types.map((label) => ({ value: label, label })),
  ]

  return (
    <div className="grid gap-3">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-3">
        <Input
          type="search"
          aria-label={`Search ${what}`}
          placeholder={`Search ${what}…`}
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
          className="w-56"
        />
        {inventory ? (
          <>
            <Select
              items={kindItems}
              value={filter.kind}
              onValueChange={(kind) => set({ kind: kind ?? "" })}
            >
              <SelectTrigger aria-label="Filter by kind" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {kindItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {parents.length > 0 ? (
              <ElementPicker
                aria-label="Filter by parent"
                labels={labels!}
                candidates={parents}
                value={filter.parent}
                onChange={(parent) => set({ parent })}
                placeholder="Any parent"
                clearLabel="Any parent"
                className="w-44"
              />
            ) : null}
            <Select
              items={EXTERNAL_ITEMS}
              value={filter.external}
              onValueChange={(external) => set({ external: external ?? "" })}
            >
              <SelectTrigger
                aria-label="Filter by internal or external"
                className="w-48"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXTERNAL_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {technologies.length > 0 ? (
              <Select
                items={technologyItems}
                value={filter.technology}
                onValueChange={(technology) =>
                  set({ technology: technology ?? "" })
                }
              >
                <SelectTrigger
                  aria-label="Filter by technology"
                  className="w-44"
                >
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
          </>
        ) : types.length > 1 ? (
          <Select
            items={typeItems}
            value={filter.type}
            onValueChange={(type) => set({ type: type ?? "" })}
          >
            <SelectTrigger aria-label="Filter by type" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {typeItems.map((item) => (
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
      {elements.length === 0 ? (
        empty
      ) : rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          No {what} match the search and filter.{" "}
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
              {sortable("name", "Name")}
              {inventory ? (
                <>
                  {sortable("kind", "C4 kind")}
                  {sortable("parent", "Parent")}
                </>
              ) : (
                <TableHead>Type</TableHead>
              )}
              {sortable("technology", "Technologies")}
              {inventory ? (
                <TableHead>External</TableHead>
              ) : (
                <Tooltip>
                  <TooltipTrigger render={<TableHead className="text-right" />}>
                    Links
                  </TooltipTrigger>
                  <TooltipContent>
                    Relationships that start or end here
                  </TooltipContent>
                </Tooltip>
              )}
              <TableHead className="w-0">
                <span className="sr-only">Open</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((element) => {
              const current = element.id === selectedId
              const type = containerTypeInfo(element.containerType)?.label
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
                        className={tintOf(model, element)}
                        icon={elementIcon(element.kind, element.containerType)}
                      />
                      {element.name}
                    </Link>
                  </TableCell>
                  {inventory ? (
                    <>
                      {/* The kind stands alone; what the element is beyond it is said below it. */}
                      <TableCell>
                        {kindInfo(element.kind)?.singular ?? element.kind}
                        {type ? (
                          <span className="block text-xs text-muted-foreground">
                            {type}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {parentPathOf(element) || "—"}
                      </TableCell>
                    </>
                  ) : (
                    <TableCell>{typeLabelOf(element)}</TableCell>
                  )}
                  <TableCell
                    className={inventory ? "whitespace-normal" : undefined}
                  >
                    <TechnologyNames owner={element} />
                  </TableCell>
                  {inventory ? (
                    <TableCell>
                      {element.external == null
                        ? "—"
                        : element.external
                          ? "External"
                          : "Internal"}
                    </TableCell>
                  ) : (
                    // A list across the model has no room for the count; an element's own scope shows it.
                    <TableCell className="text-right tabular-nums">
                      {links.get(element.id) ?? 0}
                    </TableCell>
                  )}
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Link
                            to={openHref(element)}
                            aria-label={`Open ${element.name}`}
                            onClick={(event) => event.stopPropagation()}
                            className={buttonVariants({
                              variant: "ghost",
                              size: "icon-xs",
                            })}
                          />
                        }
                      >
                        <ArrowRightIcon />
                      </TooltipTrigger>
                      <TooltipContent>Open</TooltipContent>
                    </Tooltip>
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
