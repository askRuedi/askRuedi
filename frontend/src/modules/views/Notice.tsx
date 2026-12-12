import type { CatchUp, Element, Model, Pending, ViewDetail } from "@/api/types"
import { Button } from "@/components/ui/button"
import { kindInfo } from "../model/kinds"
import { ancestorsOf } from "./choices"

/**
 * How a list of elements is called in a sentence: one by its kind ("container"), several of
 * one kind by its plural ("containers"), several of mixed kinds "elements".
 */
function nounOf(elements: Element[]): string {
  const kinds = new Set(elements.map((e) => e.kind))
  const info = kinds.size === 1 ? kindInfo(elements[0]?.kind) : undefined
  if (elements.length === 1) {
    return info?.singular.toLowerCase() ?? "element"
  }
  return info?.plural.toLowerCase() ?? "elements"
}

/** What the notice says about each list of `pending`; null, or empty, when there is nothing. */
export function noticeTexts(
  pending: Pending,
  view: ViewDetail,
  model: Model
): { add: string | null; remove: string | null; conflicts: string[] } {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const elementsOf = (ids: string[] | undefined) =>
    (ids ?? []).flatMap((id) => {
      const element = byId.get(id)
      return element ? [element] : []
    })
  const names = (elements: Element[]) => elements.map((e) => e.name).join(", ")

  const adds = elementsOf(pending.add)
  const add =
    adds.length === 0
      ? null
      : adds.length === 1
        ? `1 ${nounOf(adds)} fits this view and is not on it: ${names(adds)}`
        : `${adds.length} ${nounOf(adds)} fit this view and are not on it: ${names(adds)}`

  const removes = elementsOf(pending.remove)
  const remove =
    removes.length === 0
      ? null
      : removes.length === 1
        ? `${removes[0].name} no longer fits this view.`
        : `${removes.length} ${nounOf(removes)} no longer fit this view: ${names(removes)}.`

  const cards = new Set(view.elements.map((e) => e.element))
  const conflicts = elementsOf(pending.conflicts).map((element) => {
    const holder = ancestorsOf(byId, element.id).find((a) => cards.has(a))
    const holderName = holder ? byId.get(holder)?.name : undefined
    return holderName
      ? `${element.name} is now part of ${holderName}, which is on this view.`
      : `${element.name} now contains what this view is about.`
  })

  return { add, remove, conflicts }
}

/** The buttons of each bar and what each sends. The component renders its buttons from this. */
export const noticeActions: Record<
  "add" | "remove" | "conflicts",
  { label: string; body: CatchUp }[]
> = {
  add: [
    { label: "Add", body: { add: "accept" } },
    { label: "Dismiss", body: { add: "dismiss" } },
  ],
  remove: [
    { label: "Remove", body: { remove: "accept" } },
    { label: "Keep", body: { remove: "dismiss" } },
  ],
  conflicts: [{ label: "Remove", body: { conflicts: "accept" } }],
}

/**
 * How many elements each list of `pending` holds, as the compact notice says it: one line
 * for what is missing, one for what no longer fits. Null when the list is empty.
 */
export function noticeSummary(pending: Pending): {
  missing: string | null
  misfit: string | null
} {
  const add = pending.add?.length ?? 0
  const gone = (pending.remove?.length ?? 0) + (pending.conflicts?.length ?? 0)
  return {
    missing:
      add === 0
        ? null
        : add === 1
          ? "1 element not shown"
          : `${add} elements not shown`,
    misfit:
      gone === 0
        ? null
        : gone === 1
          ? "1 element no longer fits"
          : `${gone} elements no longer fit`,
  }
}

/**
 * What the model has changed under the view: a bar for the additions, one for the removals
 * and one for the conflicts, which can only be removed. Nothing when nothing is pending.
 * The server takes conflicts all at once, so their bar has one Remove for all its lines.
 */
export function Notice({
  view,
  model,
  onCatchUp,
  pending,
}: {
  view: ViewDetail
  model: Model
  onCatchUp: (body: CatchUp) => void
  /** A decision is on its way: the buttons wait. */
  pending?: boolean
}) {
  const texts = noticeTexts(view.pending, view, model)
  const bars: { key: keyof typeof noticeActions; lines: string[] }[] = [
    { key: "add" as const, lines: texts.add ? [texts.add] : [] },
    { key: "remove" as const, lines: texts.remove ? [texts.remove] : [] },
    { key: "conflicts" as const, lines: texts.conflicts },
  ].filter((bar) => bar.lines.length > 0)
  if (bars.length === 0) return null

  return (
    <div aria-label="Notice" className="grid border-b bg-muted text-sm">
      {bars.map((bar) => (
        <div
          key={bar.key}
          className="flex items-center gap-3 border-b px-3 py-1.5 last:border-b-0"
        >
          <div className="min-w-0 flex-1">
            {bar.lines.map((line) => (
              <p key={line} className="text-foreground">
                {line}
              </p>
            ))}
          </div>
          <div className="flex shrink-0 gap-1.5">
            {noticeActions[bar.key].map((action) => (
              <Button
                key={action.label}
                size="xs"
                variant="outline"
                disabled={pending}
                onClick={() => onCatchUp(action.body)}
              >
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
