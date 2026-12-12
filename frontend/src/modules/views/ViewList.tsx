import { useState } from "react"
import { Link } from "react-router-dom"
import {
  CheckIcon,
  CopyIcon,
  LayoutGridIcon,
  PanelLeftIcon,
  PlusIcon,
  Trash2Icon,
  WaypointsIcon,
  XIcon,
} from "lucide-react"

import type { View } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { SidebarGroupLabel } from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { KIND_LABEL, VIEW_KINDS } from "./kinds"

/** The line an agent needs to find a view over MCP. */
export function referenceOfView(
  view: Pick<View, "id" | "name">,
  workspace: string
): string {
  return `view "${view.name}" id=${view.id} workspace=${workspace}`
}

/** The views in a section per kind, in the order of the kinds, keeping those whose name matches. */
function sectionsOf(views: View[], filter: string) {
  const needle = filter.trim().toLowerCase()
  return VIEW_KINDS.map((k) => ({
    ...k,
    views: views.filter(
      (v) => v.kind === k.kind && v.name.toLowerCase().includes(needle)
    ),
  }))
}

/**
 * The left pane: the workspace's views in a section per C4 level, with a filter, a button
 * that starts a new view and one that folds the pane away. "All views" leads to the library.
 * Each row is a link that opens the view. On hover or focus a row offers to copy a
 * reference for an agent and to delete the view.
 */
export function ViewList({
  views,
  selectedId,
  filter,
  onFilter,
  onDelete,
  onCopy,
  onNew,
  onCollapse,
}: {
  views: View[]
  selectedId: string | null
  filter: string
  onFilter: (filter: string) => void
  onDelete: (view: View) => void
  /** Settles when the reference is on the clipboard; fails when it could not be put there. */
  onCopy: (view: View) => Promise<unknown>
  /** Starts a new view. */
  onNew: () => void
  /** Folds the pane away. */
  onCollapse: () => void
}) {
  const filtering = filter.trim() !== ""
  // The row whose copy just finished, and how: a check mark, or a cross when it failed.
  const [copied, setCopied] = useState<{ id: string; ok: boolean } | null>(null)

  const copy = (view: View) => {
    const show = (ok: boolean) => {
      setCopied({ id: view.id, ok })
      setTimeout(
        () => setCopied((now) => (now?.id === view.id ? null : now)),
        1500
      )
    }
    onCopy(view).then(
      () => show(true),
      () => show(false)
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="grid gap-2 p-3 pb-2">
        <div className="flex items-center gap-1.5">
          {/* The sections below are the headings; this names the pane. */}
          <div className="mr-auto text-base font-semibold tracking-tight">
            Views
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Hide the list of views"
                  onClick={onCollapse}
                />
              }
            >
              <PanelLeftIcon />
            </TooltipTrigger>
            <TooltipContent>Hide the list of views</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button size="icon-sm" aria-label="New view" onClick={onNew} />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>New view</TooltipContent>
          </Tooltip>
        </div>
        <Input
          type="search"
          aria-label="Filter views"
          placeholder="Filter views…"
          value={filter}
          onChange={(e) => onFilter(e.target.value)}
        />
      </div>
      <nav aria-label="Views" className="min-h-0 flex-1 overflow-y-auto p-2">
        <Link
          to="?"
          aria-current={selectedId === null ? "page" : undefined}
          className={cn(
            "mb-3 flex h-8 items-center gap-2 rounded-md px-2 text-sm hover:bg-muted",
            selectedId === null &&
              "bg-primary/10 font-medium text-primary hover:bg-primary/10"
          )}
        >
          <LayoutGridIcon className="size-4" />
          All views
        </Link>
        {sectionsOf(views, filter).map((section) => (
          <section key={section.kind} className="mb-4">
            <SidebarGroupLabel render={<h2 />}>
              {KIND_LABEL[section.kind]}
            </SidebarGroupLabel>
            <ul>
              {section.views.map((view) => {
                const selected = view.id === selectedId
                return (
                  <li key={view.id}>
                    <div
                      className={cn(
                        // While the row's menu is open the pointer is elsewhere: the row stays marked.
                        "group/row flex h-8 items-center rounded-md pr-1 pl-2 text-sm hover:bg-muted has-data-popup-open:bg-muted",
                        selected &&
                          "bg-primary/10 font-medium text-primary hover:bg-primary/10"
                      )}
                    >
                      <Link
                        to={`?view=${encodeURIComponent(view.id)}`}
                        aria-current={selected ? "true" : undefined}
                        className="flex h-full min-w-0 flex-1 items-center gap-2"
                      >
                        <WaypointsIcon className="size-3.5 shrink-0 opacity-70" />
                        <span className="min-w-0 truncate">{view.name}</span>
                      </Link>
                      <div className="hidden shrink-0 items-center group-focus-within/row:flex group-hover/row:flex">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Copy a reference to ${view.name}`}
                                onClick={() => copy(view)}
                              />
                            }
                          >
                            {copied?.id !== view.id ? (
                              <CopyIcon />
                            ) : copied.ok ? (
                              <CheckIcon />
                            ) : (
                              <XIcon />
                            )}
                          </TooltipTrigger>
                          <TooltipContent>
                            {copied?.id === view.id && !copied.ok
                              ? "Could not copy: the browser refused the clipboard"
                              : "Copy a reference for an agent"}
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Delete ${view.name}`}
                                onClick={() => onDelete(view)}
                              />
                            }
                          >
                            <Trash2Icon />
                          </TooltipTrigger>
                          <TooltipContent>Delete</TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            {section.views.length === 0 ? (
              <p className="px-2 py-1 text-sm text-muted-foreground">
                {filtering ? "No match" : "None yet"}
              </p>
            ) : null}
          </section>
        ))}
      </nav>
    </div>
  )
}
