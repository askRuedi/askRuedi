import { useQueries } from "@tanstack/react-query"
import { PanelLeftIcon, PlusIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"

import type { Model, View, ViewDetail, ViewKind } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useShellLayout } from "@/shell/layout"
import { PALETTE } from "../model/c4Colour"
import { labelOf } from "../model/kinds"
import { framesOf } from "./frames"
import { buildGraph } from "./graph"
import { KIND_LABEL, VIEW_KINDS } from "./kinds"
import { viewQuery } from "./queries"

/** What a view is about, in words: its scope by full name, or the workspace for a landscape. */
export function scopeLabel(
  view: Pick<View, "scope">,
  model: Model | undefined,
  workspaceName: string
): string {
  if (!view.scope) return workspaceName
  return model ? labelOf(model, view.scope) : ""
}

/**
 * A view drawn small: its cards as filled boxes in their colours, the frames around them
 * and a straight stroke for every line. It is a picture of the layout, not of the labels.
 */
export function ViewThumbnail({
  view,
  model,
}: {
  view: ViewDetail
  model: Model
}) {
  const drawn = useMemo(() => {
    const graph = buildGraph(view, model)
    const cards = graph.nodes.map((n) => ({
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      width: n.data.width,
      height: n.data.height,
      row: n.data.paletteRow,
      tint: n.data.tint,
    }))
    const frames = framesOf(cards, model)
    const boxes = [...cards, ...frames]
    if (boxes.length === 0) return null
    const left = Math.min(...boxes.map((b) => b.x))
    const top = Math.min(...boxes.map((b) => b.y))
    const right = Math.max(...boxes.map((b) => b.x + b.width))
    const bottom = Math.max(...boxes.map((b) => b.y + b.height))
    const centre = new Map(
      cards.map((c) => [c.id, [c.x + c.width / 2, c.y + c.height / 2]])
    )
    const lines = graph.edges.flatMap((e) => {
      const from = centre.get(e.source)
      const to = centre.get(e.target)
      return from && to ? [{ id: e.id, from, to }] : []
    })
    // Room around the drawing, so no card touches the edge of the picture.
    const pad = 40
    return {
      cards,
      frames,
      lines,
      viewBox: `${left - pad} ${top - pad} ${right - left + 2 * pad} ${bottom - top + 2 * pad}`,
    }
  }, [view, model])

  if (!drawn) {
    return (
      <p className="text-xs text-muted-foreground">Nothing on this view yet</p>
    )
  }
  return (
    <svg
      viewBox={drawn.viewBox}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden
    >
      {drawn.frames.map((f) => (
        <rect
          key={f.id}
          x={f.x}
          y={f.y}
          width={f.width}
          height={f.height}
          rx={10}
          fill="none"
          stroke="var(--c4-boundary)"
          strokeWidth={3}
          strokeDasharray="12 10"
          opacity={0.5}
        />
      ))}
      {drawn.lines.map((l) => (
        <line
          key={l.id}
          x1={l.from[0]}
          y1={l.from[1]}
          x2={l.to[0]}
          y2={l.to[1]}
          stroke="var(--edge)"
          strokeWidth={4}
          opacity={0.55}
        />
      ))}
      {drawn.cards.map((c) => (
        <rect
          key={c.id}
          x={c.x}
          y={c.y}
          width={c.width}
          height={c.height}
          rx={8}
          // A group's colour is a class that sets the palette's variables.
          className={c.tint}
          style={{
            fill: c.row ? PALETTE[c.row].fill : "var(--muted-foreground)",
            stroke: c.row ? PALETTE[c.row].border : "none",
          }}
          strokeWidth={3}
        />
      ))}
    </svg>
  )
}

type LevelFilter = ViewKind | "all"

/**
 * The start of Views: every view of the workspace as a card with a small picture of it, its
 * C4 level and what it is about, in the order of the levels. The levels above the cards
 * narrow them down; "New view" starts one.
 */
export function Library({
  workspace,
  workspaceName,
  views,
  model,
  onNew,
}: {
  workspace: string
  workspaceName: string
  views: View[]
  model: Model | undefined
  onNew: () => void
}) {
  const shell = useShellLayout()
  const [level, setLevel] = useState<LevelFilter>("all")
  const ordered = VIEW_KINDS.flatMap((k) =>
    views.filter((v) => v.kind === k.kind)
  )
  const shown = ordered.filter((v) => level === "all" || v.kind === level)
  // shortcut: one read per view for its picture; give the list its own thumbnails when workspaces hold hundreds of views.
  const details = useQueries({
    queries: shown.map((view) => viewQuery(workspace, view.id)),
  })

  return (
    <div className="h-full overflow-y-auto bg-muted/30">
      <div className="mx-auto grid max-w-6xl gap-5 p-8">
        <header className="flex items-start gap-3">
          {shell.list ? null : (
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Show the list of views"
              title="Show the list of views"
              onClick={() => shell.setList(true)}
            >
              <PanelLeftIcon />
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">
              {workspaceName} / Architecture
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">Views</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore architecture at the right level of detail, from the system
              landscape to individual components.
            </p>
          </div>
          <Button onClick={onNew}>
            <PlusIcon data-icon="inline-start" />
            New view
          </Button>
        </header>
        <div
          role="group"
          aria-label="C4 level"
          className="flex flex-wrap gap-1.5"
        >
          {[
            { key: "all" as const, label: "All levels" },
            ...VIEW_KINDS.map((k) => ({
              key: k.kind,
              label: KIND_LABEL[k.kind],
            })),
          ].map((option) => {
            const count =
              option.key === "all"
                ? views.length
                : views.filter((v) => v.kind === option.key).length
            return (
              <Button
                key={option.key}
                size="sm"
                variant={level === option.key ? "secondary" : "ghost"}
                aria-pressed={level === option.key}
                onClick={() => setLevel(option.key)}
              >
                {option.label}
                <span className="text-muted-foreground tabular-nums">
                  {count}
                </span>
              </Button>
            )
          })}
        </div>
        {shown.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {views.length === 0
                ? "This workspace has no views yet."
                : `No ${KIND_LABEL[level as ViewKind].toLowerCase()} yet.`}
            </p>
            <Button variant="outline" className="mt-3" onClick={onNew}>
              <PlusIcon data-icon="inline-start" />
              New view
            </Button>
          </div>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {shown.map((view, i) => {
              const detail = details[i]?.data
              const scope = scopeLabel(view, model, workspaceName)
              return (
                <li key={view.id}>
                  <Link
                    to={`?view=${encodeURIComponent(view.id)}`}
                    className={cn(
                      "group block overflow-hidden rounded-xl border bg-card shadow-xs outline-none",
                      "hover:border-primary/50 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
                    )}
                  >
                    <div className="flex h-44 items-center justify-center border-b bg-muted/40 p-3">
                      {detail && model ? (
                        <ViewThumbnail view={detail} model={model} />
                      ) : (
                        <Skeleton className="h-full w-full" />
                      )}
                    </div>
                    <div className="grid gap-1 p-4">
                      <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        {KIND_LABEL[view.kind]}
                        {scope ? ` · ${scope}` : ""}
                      </p>
                      <h2 className="text-base font-semibold group-hover:text-primary">
                        {view.name}
                      </h2>
                      {view.description ? (
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {view.description}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
