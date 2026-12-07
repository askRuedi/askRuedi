import type { Element, Kind, View, ViewKind } from "@/api/types"
import { viewKindInfo } from "./kinds"

/** The kind of view that zooms into an element of this kind, if any. */
export function zoomKindOf(kind: Kind): ViewKind | null {
  if (kind === "software_system") return "container"
  if (kind === "container") return "component"
  return null
}

/** What the zoom action of an element of this kind is called: "Containers" or "Components". */
export function zoomLabel(kind: Kind): string | null {
  const zoom = zoomKindOf(kind)
  return zoom ? (viewKindInfo(zoom)?.section ?? null) : null
}

/** The views that zoom into an element: the right kind, scoped to it, by name. */
export function deeperViews(views: View[], element: Element): View[] {
  const kind = zoomKindOf(element.kind)
  if (!kind) return []
  return views
    .filter((v) => v.kind === kind && v.scope === element.id)
    .sort((a, b) => a.name.localeCompare(b.name))
}
