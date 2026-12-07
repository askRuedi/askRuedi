import { createContext, useCallback, useContext, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { ZoomInIcon } from "lucide-react"

import type { Element, View } from "@/api/types"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useViewList } from "./queries"
import { newViewHref, viewHref } from "./useViews"
import { deeperViews, zoomKindOf, zoomLabel } from "./zoom"

/** What a card needs to zoom in: the views to choose from, and the way to go to one. */
export type ZoomIn = {
  views: View[]
  /** Opens the view; without one, the new-view form for the element's deeper kind. */
  go: (element: Element, view?: View) => void
}

/** Provided by the canvas; a card outside one has no zoom action. */
export const ZoomContext = createContext<ZoomIn | null>(null)

/** The zoom of the canvas. Null while the views load: zooming then could miss a view. */
export function useZoomIn(workspace: string): ZoomIn | null {
  const views = useViewList(workspace).data
  const navigate = useNavigate()
  const go = useCallback(
    (element: Element, view?: View) => {
      const kind = zoomKindOf(element.kind)
      if (view) navigate(viewHref(workspace, view.id))
      else if (kind) navigate(newViewHref(workspace, kind, element.id))
    },
    [navigate, workspace]
  )
  return useMemo(() => (views ? { views, go } : null), [views, go])
}

/**
 * The action on a card that goes one level deeper: "Containers" on a software system,
 * "Components" on a container. One view opens it, several offer a menu of them, none opens
 * the new-view form. It shows on hover and focus, and neither drags nor connects the card.
 */
export function ZoomButton({ element }: { element: Element }) {
  const zoom = useContext(ZoomContext)
  const label = zoomLabel(element.kind)
  if (!zoom || !label) return null
  const deeper = deeperViews(zoom.views, element)

  // The classes keep the card from being dragged or panned by a press on the button.
  const className =
    "nodrag nopan absolute right-2 -bottom-3 z-10 flex items-center gap-1 rounded border bg-card px-1.5 py-0.5 text-[10.5px] font-medium text-card-foreground opacity-0 shadow-sm group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring data-popup-open:opacity-100"
  const icon = <ZoomInIcon aria-hidden className="size-3" />

  if (deeper.length > 1) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          className={className}
          aria-label={label}
          onClick={(event) => event.stopPropagation()}
        >
          {icon}
          {label}
        </DropdownMenuTrigger>
        {/* The menu is outside the card in the page, but clicks reach the card in React. */}
        <DropdownMenuContent
          align="end"
          className="w-56"
          onClick={(event) => event.stopPropagation()}
        >
          {deeper.map((view) => (
            <DropdownMenuItem
              key={view.id}
              onClick={() => zoom.go(element, view)}
            >
              {view.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation()
        zoom.go(element, deeper[0])
      }}
    >
      {icon}
      {label}
    </button>
  )
}
