import type { Side } from "@/api/types"
import type { Box } from "./frames"

/**
 * A point of a card a line attaches to: a side and how far along it, in percent from the
 * left or from the top. There are sixteen, as on a rectangle in draw.io: the four corners
 * and the quarter points of every side. The corners belong to the top and the bottom side,
 * so no point has two names.
 */
export type Anchor = { side: Side; at: number }

/** The percentages along each side that are points. */
export const POINTS: Record<Side, number[]> = {
  top: [0, 25, 50, 75, 100],
  bottom: [0, 25, 50, 75, 100],
  left: [25, 50, 75],
  right: [25, 50, 75],
}

/** The sixteen points of a card, clockwise from the top left corner. */
export const ANCHORS: Anchor[] = [
  ...POINTS.top.map((at) => ({ side: "top" as const, at })),
  ...POINTS.right.map((at) => ({ side: "right" as const, at })),
  ...[...POINTS.bottom]
    .reverse()
    .map((at) => ({ side: "bottom" as const, at })),
  ...[...POINTS.left].reverse().map((at) => ({ side: "left" as const, at })),
]

const LETTER: Record<Side, string> = {
  top: "t",
  right: "r",
  bottom: "b",
  left: "l",
}
const SIDE = new Map(
  (Object.entries(LETTER) as [Side, string][]).map(([side, l]) => [l, side])
)

/** The id of the handle React Flow knows a point by: "t25", "r50". */
export function handleOf(anchor: Anchor): string {
  return `${LETTER[anchor.side]}${anchor.at}`
}

/** The point a handle stands for, or null without a handle or with one that is none. */
export function anchorOfHandle(
  handle: string | null | undefined
): Anchor | null {
  const side = handle ? SIDE.get(handle[0]) : undefined
  const at = Number(handle?.slice(1))
  return side && POINTS[side].includes(at) ? { side, at } : null
}

/** How round the corners of a card are drawn (`rounded-md`), in pixels. */
export const CARD_RADIUS = 6
/**
 * How far a corner point lies in from the corner of the card's box: on the middle of the
 * curve that rounds the corner, where the outline is, not in the empty space outside it.
 */
export const CORNER_INSET = CARD_RADIUS * (1 - Math.SQRT1_2)

/** Whether a point is one of the four corners. */
export function isCorner(anchor: Anchor): boolean {
  return (
    (anchor.side === "top" || anchor.side === "bottom") &&
    (anchor.at === 0 || anchor.at === 100)
  )
}

/** Where a point lies on the outline of a card. */
export function pointOf(box: Box, anchor: Anchor): { x: number; y: number } {
  const along = anchor.at / 100
  if (anchor.side === "left" || anchor.side === "right") {
    return {
      x: anchor.side === "left" ? box.x : box.x + box.width,
      y: box.y + box.height * along,
    }
  }
  const inset = isCorner(anchor) ? CORNER_INSET : 0
  return {
    x: box.x + box.width * along + (anchor.at === 0 ? inset : -inset),
    y: anchor.side === "top" ? box.y + inset : box.y + box.height - inset,
  }
}

/**
 * The side a line leaves a point by. A point on a side leaves by that side. A corner lies
 * on two: the line leaves by the one that faces where it is going.
 */
export function exitSide(
  anchor: Anchor,
  from: { x: number; y: number },
  towards: { x: number; y: number }
): Side {
  if (!isCorner(anchor)) return anchor.side
  const outwardX = anchor.at === 0 ? from.x - towards.x : towards.x - from.x
  const outwardY =
    anchor.side === "top" ? from.y - towards.y : towards.y - from.y
  if (outwardX > outwardY) return anchor.at === 0 ? "left" : "right"
  return anchor.side
}

/**
 * The points for the lines that leave one side of a card and have none of their own, one
 * for each of `count` lines in the order they are given (sort them by where they lead, so
 * they do not cross). Each line gets its own point where the side has enough: the quarter
 * points first, the corners too when those run out, and never one that is `taken` by a line
 * placed by hand while another is free.
 */
export function spread(
  side: Side,
  count: number,
  taken: number[] = []
): number[] {
  if (count === 0) return []
  const free = (points: number[]) => points.filter((p) => !taken.includes(p))
  const inner = free([25, 50, 75])
  const pool =
    count <= inner.length
      ? inner
      : free(POINTS[side]).length >= Math.min(count, 1)
        ? free(POINTS[side])
        : POINTS[side]
  if (count === 1) {
    // One line alone takes the middle, or the free point nearest to it.
    return [[...pool].sort((a, b) => Math.abs(a - 50) - Math.abs(b - 50))[0]]
  }
  // Spread from end to end of what is free; more lines than points share them in order.
  return Array.from({ length: count }, (_, i) =>
    count <= pool.length
      ? pool[Math.round((i * (pool.length - 1)) / (count - 1))]
      : pool[Math.floor((i * pool.length) / count)]
  )
}
