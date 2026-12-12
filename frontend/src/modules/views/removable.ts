import type { ViewDetail } from "@/api/types"

/** Whether Remove from view is offered: a card, and not the scope of a system context. */
export function removableFromView(view: ViewDetail, element: string): boolean {
  if (view.kind === "system_context" && view.scope === element) return false
  return view.elements.some((card) => card.element === element)
}
