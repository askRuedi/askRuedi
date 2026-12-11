import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { CheckIcon, CopyIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"

import type { View } from "@/api/types"
import { buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { VIEW_KINDS } from "./kinds"

const actionButton = buttonVariants({ variant: "ghost", size: "icon-xs" })

/** The line an agent needs to find a view over MCP. */
export function referenceOfView(
  view: Pick<View, "id" | "name">,
  workspace: string
): string {
  return `view "${view.name}" id=${view.id} workspace=${workspace}`
}

/** The entries of the + menu, each leading to the form for a new view of that kind. */
export function newViewOptions(): { label: string; to: string }[] {
  return VIEW_KINDS.map((k) => ({ label: k.menu, to: `?new=${k.kind}` }))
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
 * The left pane: the workspace's views in a section per kind, with a filter and a + menu.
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
}: {
  views: View[]
  selectedId: string | null
  filter: string
  onFilter: (filter: string) => void
  onDelete: (view: View) => void
  /** Settles when the reference is on the clipboard; fails when it could not be put there. */
  onCopy: (view: View) => Promise<unknown>
}) {
  const navigate = useNavigate()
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
      <div className="flex items-center gap-1 border-b p-2">
        <Input
          type="search"
          aria-label="Filter views"
          placeholder="Filter views…"
          value={filter}
          onChange={(e) => onFilter(e.target.value)}
        />
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  aria-label="New view"
                  className={actionButton}
                />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>New view</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-56">
            {newViewOptions().map((option) => (
              <DropdownMenuItem
                key={option.to}
                onClick={() => navigate(option.to)}
              >
                {option.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <nav aria-label="Views" className="min-h-0 flex-1 overflow-y-auto p-2">
        {sectionsOf(views, filter).map((section) => (
          <section key={section.kind} className="mb-4">
            <div className="flex h-6 items-center pl-2">
              <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {section.section}
              </h2>
            </div>
            <ul className="mt-1">
              {section.views.map((view) => {
                const selected = view.id === selectedId
                return (
                  <li key={view.id}>
                    <div
                      className={cn(
                        // While the row's menu is open the pointer is elsewhere: the row stays marked.
                        "group/row flex h-7 items-center rounded-md pr-1 pl-2 text-sm hover:bg-muted has-data-popup-open:bg-muted",
                        selected && "bg-muted font-medium"
                      )}
                    >
                      <Link
                        to={`?view=${encodeURIComponent(view.id)}`}
                        aria-current={selected ? "true" : undefined}
                        className="flex h-full min-w-0 flex-1 items-center"
                      >
                        <span className="min-w-0 truncate">{view.name}</span>
                      </Link>
                      <div className="hidden shrink-0 items-center group-focus-within/row:flex group-hover/row:flex">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                type="button"
                                aria-label={`Copy a reference to ${view.name}`}
                                onClick={() => copy(view)}
                                className={actionButton}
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
                              <button
                                type="button"
                                aria-label={`Delete ${view.name}`}
                                onClick={() => onDelete(view)}
                                className={actionButton}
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
