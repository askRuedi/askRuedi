import { useCallback } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"

import { isApiError } from "@/api/client"
import type { View, ViewDetail, ViewKind } from "@/api/types"
import { modulePath } from "@/shell/module"
import { viewKindInfo } from "./kinds"
import { useViewData, useViewList } from "./queries"

/** What is selected on the open view. */
export type OnView =
  | { type: "nothing" }
  | { type: "element"; id: string }
  | { type: "relationship"; id: string }
  | { type: "line"; id: string }
  /** A relationship about to be drawn from this element. */
  | { type: "newRelationship"; source: string }

/** What the module shows. It is read from the address, so a link can point at it. */
export type ViewsSelection =
  | { type: "none" }
  | { type: "new"; kind: ViewKind; scope?: string }
  | { type: "view"; viewId: string; on: OnView }

/** The part of the address after the `?` for a view and what is selected on it. */
function paramsOf(viewId: string, on: OnView): URLSearchParams {
  const params = new URLSearchParams({ view: viewId })
  if (on.type === "element") params.set("element", on.id)
  else if (on.type === "relationship") params.set("relationship", on.id)
  else if (on.type === "line") params.set("line", on.id)
  else if (on.type === "newRelationship") {
    params.set("new", "relationship")
    params.set("source", on.source)
  }
  return params
}

/**
 * The view being created, wherever the address says `new=<kind>`: over the library, or over
 * the open view, which stays open behind the dialog.
 */
export function creatingOf(
  search: URLSearchParams
): { kind: ViewKind; scope?: string } | null {
  const kind = viewKindInfo(search.get("new"))?.kind
  if (!kind) return null
  const scope = search.get("scope") ?? undefined
  return scope ? { kind, scope } : { kind }
}

/**
 * `?view=<id>` opens a view, with `&element=<id>`, `&relationship=<id>` or `&line=<id>`
 * selecting something on it, or `&new=relationship&source=<id>` starting a relationship.
 * `?new=<kind>` starts a new view, with `&scope=<id>`. An open view wins over a new one.
 */
export function viewsSelectionOf(search: URLSearchParams): ViewsSelection {
  const viewId = search.get("view")
  if (viewId) return { type: "view", viewId, on: onViewOf(search) }

  const kind = viewKindInfo(search.get("new"))?.kind
  if (kind) {
    const scope = search.get("scope") ?? undefined
    return scope ? { type: "new", kind, scope } : { type: "new", kind }
  }
  return { type: "none" }
}

function onViewOf(search: URLSearchParams): OnView {
  const source = search.get("source")
  if (search.get("new") === "relationship" && source) {
    return { type: "newRelationship", source }
  }
  const element = search.get("element")
  if (element) return { type: "element", id: element }
  const relationship = search.get("relationship")
  if (relationship) return { type: "relationship", id: relationship }
  const line = search.get("line")
  if (line) return { type: "line", id: line }
  return { type: "nothing" }
}

const NOTHING: OnView = { type: "nothing" }

/** Where a view lies, with what is selected on it. For links from other places. */
export function viewHref(
  workspace: string,
  viewId: string,
  on: OnView = NOTHING
): string {
  return `${modulePath(workspace, "views")}?${paramsOf(viewId, on)}`
}

/** The part of the address after the `?` for the form of a new view. */
function newParams(kind: ViewKind, scope?: string): URLSearchParams {
  const params = new URLSearchParams({ new: kind })
  if (scope) params.set("scope", scope)
  return params
}

/** Where the form for a new view of this kind lies, for links from other places. */
export function newViewHref(
  workspace: string,
  kind: ViewKind,
  scope?: string
): string {
  return `${modulePath(workspace, "views")}?${newParams(kind, scope)}`
}

/** The views of a workspace and what is open, shared by the module's three panes. */
export function useViews(workspace: string): {
  views: View[] | undefined
  view: ViewDetail | undefined
  /** The address names a view the workspace does not have. */
  missing: boolean
  loading: boolean
  selection: ViewsSelection
  /** The view being created, in its dialog; null when none is. */
  creating: { kind: ViewKind; scope?: string } | null
  /** Closes the dialog of a new view and leaves everything else as it is. */
  cancelNew: () => void
  open: (viewId: string) => void
  select: (on: OnView) => void
  startNew: (kind: ViewKind, scope?: string) => void
  clear: () => void
} {
  const [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  const selection = viewsSelectionOf(search)
  const openId = selection.type === "view" ? selection.viewId : null
  const list = useViewList(workspace)
  const detail = useViewData(workspace, openId)
  // Stable while the same view is open, so the canvas's memos do not rebuild on every render.
  const select = useCallback(
    (on: OnView) => {
      if (openId !== null) void navigate(`?${paramsOf(openId, on)}`)
    },
    [navigate, openId]
  )
  return {
    views: list.data,
    view: detail.data,
    missing:
      openId !== null &&
      detail.isError &&
      isApiError(detail.error) &&
      detail.error.code === "not_found",
    loading: list.isPending || (openId !== null && detail.isPending),
    selection,
    creating: creatingOf(search),
    cancelNew: () => {
      const next = new URLSearchParams(search)
      next.delete("new")
      next.delete("scope")
      setSearch(next)
    },
    open: (viewId) => setSearch(paramsOf(viewId, { type: "nothing" })),
    select,
    // An open view stays open behind the dialog.
    startNew: (kind, scope) => {
      const next = newParams(kind, scope)
      if (openId !== null) next.set("view", openId)
      setSearch(next)
    },
    clear: () => setSearch({}),
  }
}
