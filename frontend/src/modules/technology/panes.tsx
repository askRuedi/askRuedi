import { useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  ChartNoAxesColumnIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleOffIcon,
  HouseIcon,
  LayersIcon,
  PlusIcon,
  RadarIcon,
} from "lucide-react"

import type { Technology } from "@/api/types"
import { useKept } from "@/app/kept"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SortableHead, type Sort } from "@/app/SortableHead"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  CATEGORIES,
  DETAIL_TABS,
  detailHref,
  labelIn,
  LIFECYCLES,
  matching,
  nameKey,
  pageOf,
  RADARS,
  type DetailTab,
  type Page,
} from "./catalogue"
import { Overview } from "./Overview"
import { Count } from "./parts"
import { useTechnologies } from "./queries"
import { Radar } from "./Radar"
import { StateChip } from "./TechnologyChip"
import { TechnologyForm } from "./TechnologyForm"
import { TechnologySearch } from "./TechnologySearch"
import { TechnologyDetail } from "./TechnologyDetail"
import { TechnologyIcon } from "./TechnologyIcon"
import { UsageAnalysis } from "./UsageAnalysis"

/** What of the address outlasts picking a technology: the page, and a filter a link asked for. */
const KEPT = ["page", "category", "lifecycle", "radar", "usage"]

/**
 * The address of the catalogue: `?technology=<id>` selects one, `?new=technology` starts
 * one. It is read from the address, so a link can point at a technology.
 */
function useCatalogue(workspace: string) {
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const technologies = useTechnologies(workspace)
  const selectedId = search.get("technology")
  const go = (change: Record<string, string>) =>
    navigate(addressWith(search, change))
  const tab = DETAIL_TABS.find((t) => t.value === search.get("tab"))?.value
  return {
    technologies,
    creating: search.get("new") === "technology",
    selectedId,
    selected: technologies.data?.find((t) => t.id === selectedId),
    /** The tab of the technology's own page, when the address is that page. */
    tab: selectedId ? (tab as DetailTab | undefined) : undefined,
    select: (id: string) => go({ technology: id }),
    clear: () => go({}),
  }
}

/**
 * The address after a pick or its end: `change` and nothing else of the selection, on the
 * page and under the filter the address already names.
 */
export function addressWith(
  search: URLSearchParams,
  change: Record<string, string>
): string {
  const next = new URLSearchParams(change)
  for (const name of KEPT) {
    const value = search.get(name)
    if (value !== null && !next.has(name)) next.set(name, value)
  }
  // The bare address is the overview: the catalogue with nothing picked says its name.
  return next.size > 0 ? `?${next}` : "?page=catalogue"
}

const PAGES: { page: Page; label: string; icon: typeof LayersIcon }[] = [
  { page: "overview", label: "Overview", icon: HouseIcon },
  { page: "catalogue", label: "Catalogue", icon: LayersIcon },
  { page: "radar", label: "Technology radar", icon: RadarIcon },
  { page: "usage", label: "Usage analysis", icon: ChartNoAxesColumnIcon },
]

/**
 * The left pane: the pages of the module, and nothing else. A technology's own page is
 * part of the catalogue, so Catalogue stays marked there.
 */
export function TechnologyList() {
  const [search] = useSearchParams()
  const current = pageOf(search)
  return (
    <nav aria-label="Technologies" className="flex h-full flex-col p-1">
      <h2 className="px-4 pt-3 text-lg font-semibold tracking-tight">
        Technologies
      </h2>
      <SidebarGroup>
        <SidebarGroupLabel render={<h3 />}>Workspaces</SidebarGroupLabel>
        <SidebarMenu>
          {PAGES.map(({ page, label, icon: Icon }) => (
            <SidebarMenuItem key={page}>
              <SidebarMenuButton
                isActive={page === current}
                render={
                  <Link
                    to={`?page=${page}`}
                    aria-current={page === current ? "page" : undefined}
                  />
                }
              >
                <Icon />
                {label}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </nav>
  )
}

/** The middle pane: the page the address names. */
export function TechnologyMain({ workspace }: PaneProps) {
  const [search] = useSearchParams()
  const { selected, tab } = useCatalogue(workspace)
  switch (pageOf(search)) {
    case "overview":
      return <Overview workspace={workspace} />
    case "radar":
      return <Radar workspace={workspace} />
    case "usage":
      return <UsageAnalysis workspace={workspace} />
    default:
      return selected && tab ? (
        <TechnologyDetail
          workspace={workspace}
          technology={selected}
          tab={tab}
        />
      ) : (
        <Catalogue workspace={workspace} />
      )
  }
}

type SortKey = "name" | "category" | "lifecycle" | "radar" | "uses"
export type Filter = {
  query: string
  category: string
  lifecycle: string
  radar: string
  usage: "" | "used" | "unused"
}
const CATEGORY_ITEMS = [{ value: "", label: "Category: All" }, ...CATEGORIES]
const LIFECYCLE_ITEMS = [{ value: "", label: "Lifecycle: All" }, ...LIFECYCLES]
const RADAR_ITEMS = [{ value: "", label: "Radar: All" }, ...RADARS]
const USAGE_ITEMS: { value: Filter["usage"]; label: string }[] = [
  { value: "", label: "Usage: All" },
  { value: "used", label: "In use" },
  { value: "unused", label: "Unused" },
]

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

/** The filter a link asks the catalogue for: `?radar=unclassified`, `?usage=unused`. */
function presetOf(search: URLSearchParams): Partial<Filter> | null {
  const preset: Partial<Filter> = {}
  for (const name of ["category", "lifecycle", "radar"] as const) {
    const value = search.get(name)
    if (value) preset[name] = value
  }
  const usage = search.get("usage")
  if (usage === "used" || usage === "unused") preset.usage = usage
  return Object.keys(preset).length > 0 ? preset : null
}

/** The catalogue: every technology of the workspace, used or not, to search, filter and sort. */
function Catalogue({ workspace }: PaneProps) {
  const { technologies, selectedId, select } = useCatalogue(workspace)
  const [search] = useSearchParams()
  const navigate = useNavigate()
  // A link from the overview names its filter in the address; the first change made here takes it over.
  const preset = presetOf(search)
  const selection = selectedId
    ? `?technology=${encodeURIComponent(selectedId)}`
    : "?page=catalogue"
  const [state, setState] = useKept<{
    filter: Filter
    sort: Sort<SortKey> | null
  }>(`ruedi:${workspace}:technologies`, { filter: NO_FILTER, sort: null })
  const all = technologies.data
  const filter = preset ? { ...NO_FILTER, ...preset } : state.filter
  const keep = (next: Filter) => {
    setState({ ...state, filter: next })
    if (preset) void navigate(selection, { replace: true })
  }
  const set = (change: Partial<Filter>) => keep({ ...filter, ...change })
  const filtering = Object.values(filter).some((value) => value.trim() !== "")
  const clear = () => keep(NO_FILTER)
  const rows = all ? catalogueRows(all, filter, state.sort) : []
  const sortable = (column: SortKey, label: string) => (
    <SortableHead
      column={column}
      label={label}
      sort={state.sort}
      onSort={(sort) => setState({ ...state, sort })}
    />
  )
  const add = <AddTechnology workspace={workspace} onPick={select} />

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
            items={CATEGORY_ITEMS}
            value={filter.category}
            onValueChange={(category) => set({ category: category ?? "" })}
          >
            <SelectTrigger aria-label="Filter by category" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={LIFECYCLE_ITEMS}
            value={filter.lifecycle}
            onValueChange={(lifecycle) => set({ lifecycle: lifecycle ?? "" })}
          >
            <SelectTrigger aria-label="Filter by lifecycle" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LIFECYCLE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={RADAR_ITEMS}
            value={filter.radar}
            onValueChange={(radar) => set({ radar: radar ?? "" })}
          >
            <SelectTrigger
              aria-label="Filter by radar recommendation"
              className="w-36"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RADAR_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={USAGE_ITEMS}
            value={filter.usage}
            onValueChange={(usage) => set({ usage: usage ?? "" })}
          >
            <SelectTrigger aria-label="Filter by usage" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {USAGE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {filtering ? (
            <Button variant="ghost" onClick={clear}>
              Clear filters
            </Button>
          ) : null}
        </div>

        {technologies.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              The catalogue could not be loaded: {technologies.error.message}
            </AlertDescription>
          </Alert>
        ) : !all ? (
          <Skeleton className="h-64" />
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
            <Button variant="link" className="h-auto p-0" onClick={clear}>
              Show all
            </Button>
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
                <TableHead className="sr-only">Open</TableHead>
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
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <span className="block text-xs text-muted-foreground" />
                          }
                        >
                          {t.elements} E / {t.relationships} R
                        </TooltipTrigger>
                        <TooltipContent>{`${t.elements} elements, ${t.relationships} relationships`}</TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="sr-only">
                      {current ? "Selected" : ""}
                    </TableCell>
                    <TableCell className="w-8 p-0">
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Link
                              to={detailHref(workspace, t.id)}
                              aria-label={`Open ${t.name}: usage and related technologies`}
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="inline-flex rounded-sm p-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                            />
                          }
                        >
                          <ChevronRightIcon className="size-4" />
                        </TooltipTrigger>
                        <TooltipContent>
                          Usage and related technologies
                        </TooltipContent>
                      </Tooltip>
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

/**
 * "+ Technology": the same search an element's list has, without anything to assign to.
 * An entry of the workspace is opened, a suggested one is added and opened, and a name of
 * one's own opens the form of a new technology with that name.
 */
function AddTechnology({
  workspace,
  onPick,
}: PaneProps & { onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  // After a pick the focus goes on to the inspector; after Escape the button gets it back.
  const picked = useRef(false)
  const done = () => {
    picked.current = true
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button />}>
        <PlusIcon />
        Technology
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(26rem,calc(100vw-2rem))] gap-2"
        finalFocus={() => {
          if (!picked.current) return true
          picked.current = false
          // The inspector that just opened, at its first field; nowhere when it is a drawer that is shut.
          return (
            document.querySelector<HTMLElement>(
              'aside[aria-label="Details"] input'
            ) ?? false
          )
        }}
      >
        <p className="text-sm font-semibold">Add a technology</p>
        <TechnologySearch
          workspace={workspace}
          assigns={false}
          autoFocus
          onPick={(technology) => {
            done()
            onPick(technology.id)
          }}
          onScratch={(name) => {
            done()
            void navigate(`?new=technology&name=${encodeURIComponent(name)}`)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** The right pane: the selected technology's form, a new one's, or what to do. */
export function TechnologyDetails({ workspace }: PaneProps) {
  const { technologies, creating, selected, selectedId, tab, select, clear } =
    useCatalogue(workspace)
  const [search] = useSearchParams()
  const name = search.get("name") ?? ""
  if (creating) {
    return (
      <TechnologyForm
        // Another name asked for is another new technology.
        key={`new:${name}`}
        name={name}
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
        // On its own page the usage is in the middle; it is not said twice.
        usage={tab ? undefined : detailHref(workspace, selected.id, "usage")}
        onCreated={(created) => select(created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  if (technologies.isPending) return <Skeleton className="m-4 h-40" />
  return (
    <p className="p-4 text-sm text-muted-foreground">
      {selectedId
        ? "This technology is no longer in the catalogue. It may have been deleted."
        : "Pick a technology to see and change its details, or add one with the + Technology button."}
    </p>
  )
}
