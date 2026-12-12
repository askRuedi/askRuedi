import type {
  LineLayout,
  Model,
  Relationship,
  ViewDetail,
  ViewLine,
} from "@/api/types"
import { anchorOfHandle } from "./anchors"
import { canConnect } from "../model/kinds"
import { ancestorsOf } from "./choices"

/** Whether a line may be dropped: Model allows the two kinds, the ends differ, and neither is inside the other. */
export function mayDrop(model: Model, source: string, target: string): boolean {
  if (source === target) return false
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const from = byId.get(source)
  const to = byId.get(target)
  if (!from || !to || !canConnect(from.kind, to.kind)) return false
  return (
    !ancestorsOf(byId, source).includes(target) &&
    !ancestorsOf(byId, target).includes(source)
  )
}

/**
 * Draws a relationship: creates it through Model, stores the points it was drawn between
 * on the view, returns it. Rejects with Model's problem when Model refuses; then no points
 * are stored.
 */
export async function connect(
  deps: {
    createRelationship(body: {
      source: string
      target: string
    }): Promise<Relationship>
    attach(relationship: string, body: LineLayout): Promise<unknown>
  },
  ends: {
    source: string
    target: string
    sourceHandle?: string | null
    targetHandle?: string | null
  }
): Promise<Relationship> {
  const created = await deps.createRelationship({
    source: ends.source,
    target: ends.target,
  })
  const source = anchorOfHandle(ends.sourceHandle)
  const target = anchorOfHandle(ends.targetHandle)
  // Connected from the menu there are no handles: the line attaches automatically.
  if (source || target) {
    await deps.attach(created.id, {
      sourceSide: source?.side ?? null,
      sourceAt: source?.at ?? null,
      targetSide: target?.side ?? null,
      targetAt: target?.at ?? null,
      routing: null,
    })
  }
  return created
}

/** Whether a reconnect is only a change of point: the same two cards. */
export function isReattach(
  line: ViewLine,
  connection: { source: string; target: string }
): boolean {
  return line.source === connection.source && line.target === connection.target
}

/**
 * The card "Connect" waits on, while it is still a card on the view. Once it is not (taken
 * off here, by the notice or by someone else), the wait is over: no relationship may be drawn
 * from it.
 */
export function waitingSource(
  from: string | null,
  view: ViewDetail
): string | null {
  return from !== null && view.elements.some((e) => e.element === from)
    ? from
    : null
}
