import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQueries } from "@tanstack/react-query"
import {
  ArrowUpRightIcon,
  BoxesIcon,
  MapIcon,
  PlusIcon,
  PuzzleIcon,
  TargetIcon,
  type LucideIcon,
} from "lucide-react"

import type { View, ViewKind } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import type { DetailSection, DetailSectionProps } from "@/shell/module"
import { ELEMENT_SUBJECT } from "../model/kinds"
import { Metric } from "../model/OverviewTab"
import { useModelData } from "../model/queries"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { KIND_LABEL } from "./kinds"
import {
  hrefFromElement,
  matchingViews,
  viewKindsFor,
  viewsOfElement,
} from "./ofElement"
import { useViewsOf, viewQuery } from "./queries"
import { newViewHref } from "./useViews"

/** A view has no picture of itself to show small; its kind's icon stands for it. */
const KIND_ICON: Record<ViewKind, LucideIcon> = {
  system_landscape: MapIcon,
  system_context: TargetIcon,
  container: BoxesIcon,
  component: PuzzleIcon,
}

/** The element a section is about, with the kinds of view that can be about it. */
function useSubject(workspace: string, subjectId: string) {
  const element = useModelData(workspace).data?.elements.find(
    (e) => e.id === subjectId
  )
  return {
    name: element?.name ?? "this element",
    kinds: viewKindsFor(element?.kind),
  }
}

/** Starts a view about the element: one kind is a button, several are a menu. */
function CreateView({ workspace, subjectId }: DetailSectionProps) {
  const navigate = useNavigate()
  const { kinds } = useSubject(workspace, subjectId)
  if (kinds.length === 0) return null
  if (kinds.length === 1) {
    return (
      <Link
        to={newViewHref(workspace, kinds[0].kind, subjectId)}
        className={buttonVariants()}
      >
        <PlusIcon />
        Create view
      </Link>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants()}>
        <PlusIcon />
        Create view
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {kinds.map((k) => (
          <DropdownMenuItem
            key={k.kind}
            onClick={() => navigate(newViewHref(workspace, k.kind, subjectId))}
          >
            {KIND_LABEL[k.kind]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Model's Views tab for an element: the views about it and the other views that show it,
 * each once, with a search and a filter by kind. Opening one leads to the Views module; the
 * views themselves are not edited here.
 */
function ScopeViews({ workspace, subjectId }: DetailSectionProps) {
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<ViewKind | "">("")
  const views = useViewsOf(workspace, subjectId)
  const { name } = useSubject(workspace, subjectId)
  const all = views.data ?? []
  const { scoped, containing } = viewsOfElement(
    matchingViews(all, query, kind),
    subjectId
  )
  // What fits a view about the element and is not on it: the view's own notice, counted.
  const pending = useQueries({
    queries: scoped.map((view) => viewQuery(workspace, view.id)),
  })
  const missing = new Map(
    pending.flatMap((detail) =>
      detail.data
        ? [[detail.data.id, detail.data.pending.add?.length ?? 0]]
        : []
    )
  )
  const kinds = [...new Set(all.map((view) => view.kind))]

  const group = (
    title: string,
    list: View[],
    context: (view: View) => string
  ) =>
    list.length === 0 ? null : (
      <section aria-label={title}>
        <h2 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {title}
        </h2>
        <ul className="grid gap-3">
          {list.map((view) => {
            const Icon = KIND_ICON[view.kind]
            const href = hrefFromElement(workspace, view, subjectId)
            return (
              <li key={view.id}>
                <Card size="sm" className="flex-row items-center gap-4 px-4">
                  <Link
                    to={href}
                    tabIndex={-1}
                    aria-hidden
                    className="flex size-16 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
                  >
                    <Icon className="size-7" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold break-words">{view.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {KIND_LABEL[view.kind]}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {context(view)}
                    </p>
                  </div>
                  <Link
                    to={href}
                    aria-label={`Open ${view.name}`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Open
                    <ArrowUpRightIcon />
                  </Link>
                </Card>
              </li>
            )
          })}
        </ul>
      </section>
    )

  const kindItems: { value: ViewKind | ""; label: string }[] = [
    { value: "", label: "All view kinds" },
    ...kinds.map((k) => ({ value: k, label: KIND_LABEL[k] })),
  ]

  return (
    <div className="grid gap-6">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-3">
        <Input
          type="search"
          aria-label="Search views"
          placeholder="Search views…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-56"
        />
        {kinds.length > 1 ? (
          <Select
            items={kindItems}
            value={kind}
            onValueChange={(kind) => setKind(kind ?? "")}
          >
            <SelectTrigger aria-label="Filter by view kind" className="w-48">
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
        ) : null}
        <div className="ml-auto">
          <CreateView workspace={workspace} subjectId={subjectId} />
        </div>
      </div>
      {views.isPending ? (
        <Skeleton className="h-20" />
      ) : views.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            The views could not be loaded: {views.error.message}
          </AlertDescription>
        </Alert>
      ) : all.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No view is about {name} or shows it yet.
        </p>
      ) : scoped.length + containing.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No view matches the search and filter.{" "}
          <button
            type="button"
            className="underline underline-offset-3"
            onClick={() => {
              setQuery("")
              setKind("")
            }}
          >
            Show all
          </button>
        </p>
      ) : (
        <>
          {group(`Scoped to ${name}`, scoped, (view) => {
            const count = missing.get(view.id) ?? 0
            return count === 0
              ? `Scoped to ${name}`
              : `Scoped to ${name} · ${count} ${count === 1 ? "element that fits is" : "elements that fit are"} not on it`
          })}
          {group(
            `Other views containing ${name}`,
            containing,
            () => `Contains ${name}`
          )}
          <p className="text-sm text-muted-foreground">
            {scoped.length + containing.length}{" "}
            {scoped.length + containing.length === 1 ? "view" : "views"} ·{" "}
            {scoped.length} scoped · {containing.length} containing
          </p>
        </>
      )}
    </div>
  )
}

/** In the heading of an element in Model: its views to open, and views to start about it. */
function OpenInViews({ workspace, subjectId }: DetailSectionProps) {
  const navigate = useNavigate()
  const views = useViewsOf(workspace, subjectId)
  const { kinds } = useSubject(workspace, subjectId)
  const { scoped, containing } = viewsOfElement(views.data ?? [], subjectId)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: "outline" })}>
        Open in Views
        <ArrowUpRightIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {views.isPending ? (
          <DropdownMenuItem disabled>
            <Skeleton className="h-4 w-full" />
          </DropdownMenuItem>
        ) : views.isError ? (
          <DropdownMenuItem disabled>
            The views could not be loaded.
          </DropdownMenuItem>
        ) : scoped.length + containing.length === 0 ? (
          <DropdownMenuItem disabled>Not on any view yet.</DropdownMenuItem>
        ) : (
          [...scoped, ...containing].map((view) => (
            <DropdownMenuItem
              key={view.id}
              onClick={() =>
                navigate(hrefFromElement(workspace, view, subjectId))
              }
            >
              <span className="min-w-0 flex-1 truncate">{view.name}</span>
              <span className="text-xs text-muted-foreground">
                {KIND_LABEL[view.kind]}
              </span>
            </DropdownMenuItem>
          ))
        )}
        {kinds.length > 0 ? (
          <DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Create</DropdownMenuLabel>
            {kinds.map((k) => (
              <DropdownMenuItem
                key={k.kind}
                onClick={() =>
                  navigate(newViewHref(workspace, k.kind, subjectId))
                }
              >
                {KIND_LABEL[k.kind]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** In an element's overview: how many views are about it, and how many others show it. */
function ViewMetrics({ workspace, subjectId }: DetailSectionProps) {
  const views = useViewsOf(workspace, subjectId)
  if (!views.data) return null
  const { scoped, containing } = viewsOfElement(views.data, subjectId)
  return (
    <>
      <Metric label="Scoped views" value={scoped.length} />
      <Metric label="Containing views" value={containing.length} />
    </>
  )
}

/** Under a change of an element's parent: what its views do when it moves. */
function MoveNote({ workspace, subjectId }: DetailSectionProps) {
  const count = useViewsOf(workspace, subjectId).data?.length ?? 0
  if (count === 0) return null
  return (
    <span>
      {count === 1 ? "The view" : `The ${count} views`} that show it or are
      about it keep it, where it was put; a view it no longer fits says so and
      offers to take it off.
    </span>
  )
}

const of = (
  place: DetailSection["place"],
  Section: DetailSection["Section"]
) => ({
  subject: ELEMENT_SUBJECT,
  title: "Views",
  place,
  Section,
})

/** What Views adds to an element's scope in Model, beyond the list in its details. */
export const scopeSections: DetailSection[] = [
  of("tab", ScopeViews),
  of("actions", OpenInViews),
  of("metrics", ViewMetrics),
  of("move", MoveNote),
]
