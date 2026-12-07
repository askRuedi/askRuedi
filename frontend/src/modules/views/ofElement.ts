import type { Kind, View, ViewKind } from "@/api/types"
import { VIEW_KINDS } from "./kinds"
import { viewHref } from "./useViews"

/**
 * The views of one element, as the list answers `?element=`: those about it (it is their
 * scope) and the others that show it. A view that is both counts as about it.
 */
export function viewsOfElement(
  views: View[],
  element: string
): { scoped: View[]; containing: View[] } {
  return {
    scoped: views.filter((view) => view.scope === element),
    containing: views.filter((view) => view.scope !== element),
  }
}

/**
 * Where a view opens when it is reached from an element: with the element selected, unless
 * the element is the view's frame rather than a card on it (the scope of a container or
 * component diagram).
 */
export function hrefFromElement(
  workspace: string,
  view: Pick<View, "id" | "kind" | "scope">,
  element: string
): string {
  const frame = view.scope === element && view.kind !== "system_context"
  return viewHref(
    workspace,
    view.id,
    frame ? { type: "nothing" } : { type: "element", id: element }
  )
}

/** The kinds of view that can be about an element of this kind. */
export function viewKindsFor(kind: Kind | undefined): typeof VIEW_KINDS {
  return VIEW_KINDS.filter((k) => k.scopeKind === kind)
}

/** The views matching a search by name and a kind. */
export function matchingViews(
  views: View[],
  query: string,
  kind: ViewKind | ""
): View[] {
  const needle = query.trim().toLowerCase()
  return views.filter(
    (view) =>
      (kind === "" || view.kind === kind) &&
      view.name.toLowerCase().includes(needle)
  )
}

/**
 * The sentence for the views that lose cards when elements are deleted: those that show any
 * of them and are not deleted themselves. `views` are the views of the elements that go.
 */
export function strippedViewsNote(
  views: View[],
  subjectIds: string[]
): string | null {
  const going = new Set(subjectIds)
  const count = new Set(
    views
      .filter((view) => view.scope === null || !going.has(view.scope))
      .map((view) => view.id)
  ).size
  if (count === 0) return null
  return `It is also taken off ${count} other ${count === 1 ? "view" : "views"}.`
}
