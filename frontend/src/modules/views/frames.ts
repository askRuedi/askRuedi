import type { Element, Model } from "@/api/types"

/** A rectangle on the canvas: its top-left corner and size. */
export type Box = {
  id: string
  x: number
  y: number
  width: number
  height: number
}

/** A frame around the cards of one element that is not itself on the view. */
export type Frame = Box & {
  elementId: string
  /** 0 for an outermost frame, one more for each frame it lies in. */
  depth: number
  /** The cards inside it, its inner frames' included. */
  members: string[]
}

/** Space between a frame and what it holds. */
export const FRAME_PADDING = 28
/** Room on top for the frame's name and kind. */
export const FRAME_HEADER = 36

/**
 * The frames around a view's cards, computed from where the cards are now; they are never
 * stored. Cards that share a parent which is not itself a card lie in a frame named after
 * that parent; that parent's own parent, if it is not a card either, frames it in turn,
 * together with its other cards. Outer frames come first.
 */
export function framesOf(cards: Box[], model: Model): Frame[] {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const onView = new Set(cards.map((c) => c.id))

  // For every framed element, the boxes it directly holds: cards and the frames inside it.
  const holds = new Map<string, { cards: Box[]; inner: Set<string> }>()
  const parentFrame = new Map<string, string | null>()
  const hold = (id: string) => {
    let entry = holds.get(id)
    if (!entry) holds.set(id, (entry = { cards: [], inner: new Set() }))
    return entry
  }

  for (const card of cards) {
    const element = byId.get(card.id)
    if (!element) continue
    // The chain of ancestors up to the first one that is itself a card.
    const chain: Element[] = []
    const seen = new Set<string>([element.id])
    for (
      let p = element.parent ? byId.get(element.parent) : undefined;
      p && !onView.has(p.id) && !seen.has(p.id);
      p = p.parent ? byId.get(p.parent) : undefined
    ) {
      seen.add(p.id)
      chain.push(p)
    }
    if (chain.length === 0) continue
    hold(chain[0].id).cards.push(card)
    for (let i = 0; i < chain.length; i++) {
      const outer = chain[i + 1]?.id ?? null
      parentFrame.set(chain[i].id, outer)
      if (outer) hold(outer).inner.add(chain[i].id)
    }
  }

  const depthOf = (id: string): number => {
    let depth = 0
    for (
      let p = parentFrame.get(id);
      p && depth < holds.size;
      p = parentFrame.get(p)
    ) {
      depth++
    }
    return depth
  }

  // A model with a cycle of parents cannot be saved; `started` keeps one from looping here.
  // Only a frame that is started and not yet done is part of a cycle: a done inner frame is
  // still inside, whichever frame was computed first.
  const frames = new Map<string, Frame>()
  const started = new Set<string>()
  const frameOf = (id: string): Frame => {
    const done = frames.get(id)
    if (done) return done
    started.add(id)
    const entry = holds.get(id)!
    const inner = [...entry.inner]
      .filter((i) => frames.has(i) || !started.has(i))
      .map(frameOf)
    const boxes: Box[] = [...entry.cards, ...inner]
    const left = Math.min(...boxes.map((b) => b.x))
    const top = Math.min(...boxes.map((b) => b.y))
    const right = Math.max(...boxes.map((b) => b.x + b.width))
    const bottom = Math.max(...boxes.map((b) => b.y + b.height))
    const frame: Frame = {
      id: `frame:${id}`,
      elementId: id,
      depth: depthOf(id),
      members: [
        ...entry.cards.map((c) => c.id),
        ...inner.flatMap((f) => f.members),
      ],
      x: left - FRAME_PADDING,
      y: top - FRAME_PADDING - FRAME_HEADER,
      width: right - left + 2 * FRAME_PADDING,
      height: bottom - top + 2 * FRAME_PADDING + FRAME_HEADER,
    }
    frames.set(id, frame)
    return frame
  }

  return [...holds.keys()].map(frameOf).sort((a, b) => a.depth - b.depth)
}
