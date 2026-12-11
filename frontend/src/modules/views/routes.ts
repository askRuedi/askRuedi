import { getSmoothStepPath, Position } from "@xyflow/react"

import type { Routing, Side } from "@/api/types"
import type { Box } from "./frames"

type XY = { x: number; y: number }

/** One end of a line: where it meets its card, and the side it leaves or arrives by. */
export type End = XY & { side: Side }

/** How far a line runs straight out of a card before it turns. */
export const LINE_OFFSET = 24
/** How round the corners of a line are, unless its routing says square. */
const CORNER = 8
/** The radius of the arc a line jumps another with. */
export const JUMP = 5
/** No arc this near an end of either line: there the lines meet a card, or each other. */
const CLEAR_OF_ENDS = 14

const POSITION: Record<Side, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
}
const OUT: Record<Side, XY> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

/**
 * The corners of the right-angled route between two ends: React Flow's own smooth-step
 * path with square corners, so that it is only straight segments.
 */
export function orthogonal(source: End, target: End): XY[] {
  const [path] = getSmoothStepPath({
    sourceX: source.x,
    sourceY: source.y,
    sourcePosition: POSITION[source.side],
    targetX: target.x,
    targetY: target.y,
    targetPosition: POSITION[target.side],
    borderRadius: 0,
    offset: LINE_OFFSET,
  })
  // With no rounding every command of the path ends on a corner of the route.
  const numbers = (path.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number)
  const points: XY[] = []
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    const point = { x: numbers[i], y: numbers[i + 1] }
    const last = points[points.length - 1]
    if (!last || last.x !== point.x || last.y !== point.y) points.push(point)
  }
  return points
}

/** A line as a chain of straight pieces, with how round its corners are drawn. */
export type Route = { points: XY[]; radius: number }

/**
 * The way a line runs between its two ends. Without a routing of its own it runs as every
 * line does: at right angles with rounded corners. A curve is a chain of short pieces.
 */
export function routeBetween(
  source: End,
  target: End,
  routing: Routing | null | undefined
): Route {
  if (routing === "straight") return { points: [source, target], radius: 0 }
  if (routing === "curved") {
    const reach = Math.max(
      40,
      0.4 * Math.hypot(target.x - source.x, target.y - source.y)
    )
    const c1 = {
      x: source.x + OUT[source.side].x * reach,
      y: source.y + OUT[source.side].y * reach,
    }
    const c2 = {
      x: target.x + OUT[target.side].x * reach,
      y: target.y + OUT[target.side].y * reach,
    }
    const pieces = 32
    const points = Array.from({ length: pieces + 1 }, (_, i) => {
      const t = i / pieces
      const u = 1 - t
      return {
        x:
          u * u * u * source.x +
          3 * u * u * t * c1.x +
          3 * u * t * t * c2.x +
          t * t * t * target.x,
        y:
          u * u * u * source.y +
          3 * u * u * t * c1.y +
          3 * u * t * t * c2.y +
          t * t * t * target.y,
      }
    })
    return { points, radius: 0 }
  }
  return {
    points: orthogonal(source, target),
    radius: routing === "orthogonal" ? 0 : CORNER,
  }
}

/** How far along its route each corner of a chain lies, the first at 0. */
function distances(points: XY[]): number[] {
  const out = [0]
  for (let i = 1; i < points.length; i++) {
    out.push(
      out[i - 1] +
        Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    )
  }
  return out
}

/** The point at a distance along a chain. */
function pointAt(points: XY[], along: number[], distance: number): XY {
  const d = Math.max(0, Math.min(distance, along[along.length - 1]))
  let i = 1
  while (i < points.length - 1 && along[i] < d) i++
  const span = along[i] - along[i - 1] || 1
  const t = (d - along[i - 1]) / span
  return {
    x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
    y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
  }
}

/** Where two straight pieces cross, as the fraction along each; null when they do not. */
function crossing(
  a1: XY,
  a2: XY,
  b1: XY,
  b2: XY
): { t: number; u: number } | null {
  const ax = a2.x - a1.x
  const ay = a2.y - a1.y
  const bx = b2.x - b1.x
  const by = b2.y - b1.y
  const cross = ax * by - ay * bx
  // Parallel pieces, lying on each other or not, do not cross.
  if (Math.abs(cross) < 1e-9) return null
  const t = ((b1.x - a1.x) * by - (b1.y - a1.y) * bx) / cross
  const u = ((b1.x - a1.x) * ay - (b1.y - a1.y) * ax) / cross
  // A corner of a chain belongs to the piece that starts there, so it is found once.
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? { t, u } : null
}

/**
 * Where lines cross, and which of the two jumps: for every route, the distances along it at
 * which it bridges another with an arc. Only one line bridges a crossing. A line running
 * across jumps one running up and down; between two that run alike, the later one jumps.
 * There is no arc near an end of either line (where lines meet at a card, they connect
 * rather than cross), and none where lines only touch or lie on each other.
 */
export function jumpsOf(routes: Route[]): number[][] {
  const along = routes.map((r) => distances(r.points))
  const jumps: number[][] = routes.map(() => [])
  const clear = (i: number, d: number) =>
    d >= CLEAR_OF_ENDS && d <= along[i][along[i].length - 1] - CLEAR_OF_ENDS
  for (let i = 0; i < routes.length; i++) {
    for (let j = i + 1; j < routes.length; j++) {
      const a = routes[i].points
      const b = routes[j].points
      for (let m = 1; m < a.length; m++) {
        for (let n = 1; n < b.length; n++) {
          const hit = crossing(a[m - 1], a[m], b[n - 1], b[n])
          if (!hit) continue
          const da = along[i][m - 1] + hit.t * (along[i][m] - along[i][m - 1])
          const db = along[j][n - 1] + hit.u * (along[j][n] - along[j][n - 1])
          if (!clear(i, da) || !clear(j, db)) continue
          const flatA =
            Math.abs(a[m].x - a[m - 1].x) >= Math.abs(a[m].y - a[m - 1].y)
          const flatB =
            Math.abs(b[n].x - b[n - 1].x) >= Math.abs(b[n].y - b[n - 1].y)
          if (flatA && !flatB) jumps[i].push(da)
          else jumps[j].push(db)
        }
      }
    }
  }
  return jumps.map((list) => list.sort((x, y) => x - y))
}

const n = (value: number) => Math.round(value * 100) / 100

/**
 * The SVG path of a route: its straight pieces, its corners rounded when it has a radius,
 * and a small arc at each distance in `jumps`. An arc that would run into a corner or into
 * the arc before it is left out.
 */
export function pathOf(route: Route, jumps: number[] = []): string {
  const { points, radius } = route
  const along = distances(points)
  const total = along[along.length - 1]
  // What replaces a stretch of the chain: a rounded corner or an arc.
  type Cut = { from: number; to: number; draw: (end: XY) => string }
  const cuts: Cut[] = []
  if (radius > 0) {
    for (let i = 1; i < points.length - 1; i++) {
      const r = Math.min(
        radius,
        (along[i] - along[i - 1]) / 2,
        (along[i + 1] - along[i]) / 2
      )
      if (r < 0.5) continue
      const corner = points[i]
      cuts.push({
        from: along[i] - r,
        to: along[i] + r,
        draw: (end) => `Q${n(corner.x)},${n(corner.y)} ${n(end.x)},${n(end.y)}`,
      })
    }
  }
  for (const at of jumps) {
    const from = at - JUMP
    const to = at + JUMP
    if (from <= 0 || to >= total) continue
    if (cuts.some((cut) => from < cut.to + 1 && to > cut.from - 1)) continue
    const before = pointAt(points, along, from)
    const after = pointAt(points, along, to)
    const dx = after.x - before.x
    const dy = after.y - before.y
    // The arc bulges upwards on a line running across, to the right on one running down.
    const sweep = (Math.abs(dx) >= Math.abs(dy) ? dx > 0 : dy > 0) ? 1 : 0
    cuts.push({
      from,
      to,
      draw: (end) => `A${JUMP},${JUMP} 0 0 ${sweep} ${n(end.x)},${n(end.y)}`,
    })
  }
  cuts.sort((a, b) => a.from - b.from)

  let path = `M${n(points[0].x)},${n(points[0].y)}`
  let next = 1
  const lineTo = (distance: number) => {
    // Through every corner of the chain that lies before the distance, then to it.
    while (next < points.length - 1 && along[next] < distance - 1e-6) {
      path += ` L${n(points[next].x)},${n(points[next].y)}`
      next++
    }
    const p = pointAt(points, along, distance)
    path += ` L${n(p.x)},${n(p.y)}`
  }
  for (const cut of cuts) {
    lineTo(cut.from)
    path += ` ${cut.draw(pointAt(points, along, cut.to))}`
    while (next < points.length - 1 && along[next] <= cut.to + 1e-6) next++
  }
  lineTo(total)
  return path
}

/** A line to draw: which it is, its two ends, its routing and the text of its label. */
export type LineToRoute = {
  id: string
  source: End
  target: End
  routing?: Routing | null
  /** The label as it is shown; empty for none. */
  label: string
}

/**
 * A line as it is drawn: its path, where its label sits, and the box that holds the line
 * and its label, for whoever needs to know how much room the drawing takes.
 */
export type Drawn = {
  path: string
  labelX: number
  labelY: number
  extent: Box
}

/** The room a label takes, estimated from its text: it is at most 170 wide and two lines high. */
export function labelSize(text: string): { width: number; height: number } {
  const wide = 14 + text.length * 5.4
  return wide <= 170
    ? { width: Math.max(24, wide), height: 18 }
    : { width: 170, height: 31 }
}

const overlaps = (a: Box, b: Box, gap = 0) =>
  a.x < b.x + b.width + gap &&
  b.x < a.x + a.width + gap &&
  a.y < b.y + b.height + gap &&
  b.y < a.y + a.height + gap

/** How much of one box lies on another, as an area. */
const covered = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/** The places along a line its label is tried at, the middle first. */
const LABEL_AT = [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75, 0.18, 0.82]

/**
 * Every line of a view as it is drawn. The lines are routed, the crossings found and
 * bridged with arcs, and each label is put where it covers no card, no crossing and no
 * other label, as near the middle of its line as that allows; when no place is free, at
 * the middle. `cards` are the cards as they lie now.
 */
export function drawLines(
  lines: LineToRoute[],
  cards: Box[]
): Map<string, Drawn> {
  const routes = lines.map((l) => routeBetween(l.source, l.target, l.routing))
  const jumps = jumpsOf(routes)
  const crossings = routes.flatMap((route, i) => {
    const along = distances(route.points)
    return jumps[i].map((d) => pointAt(route.points, along, d))
  })
  const placed: Box[] = []
  const drawn = new Map<string, Drawn>()
  // The shortest lines first: they have the least room to move their label along.
  const lengths = routes.map((r) => distances(r.points).at(-1) ?? 0)
  const order = lines.map((_, i) => i).sort((a, b) => lengths[a] - lengths[b])
  for (const i of order) {
    const line = lines[i]
    const route = routes[i]
    const along = distances(route.points)
    const total = along[along.length - 1]
    let at = pointAt(route.points, along, total / 2)
    if (line.label) {
      const size = labelSize(line.label)
      const boxAt = (p: XY): Box => ({
        id: line.id,
        x: p.x - size.width / 2,
        y: p.y - size.height / 2,
        ...size,
      })
      const tried = LABEL_AT.map((f) =>
        boxAt(pointAt(route.points, along, total * f))
      )
      const offCards = (box: Box) =>
        !cards.some((card) => overlaps(box, card, 2))
      const offLabels = (box: Box) =>
        !placed.some((other) => overlaps(box, other, 2))
      const offCrossings = (box: Box) =>
        !crossings.some((c) =>
          overlaps(box, { id: "", x: c.x, y: c.y, width: 0, height: 0 }, JUMP)
        )
      const onCards = (box: Box) =>
        cards.reduce((sum, card) => sum + covered(box, card), 0)
      // Where nothing is free, another label is the worst to cover; then as little of the
      // cards as can be.
      const free =
        tried.find((b) => offLabels(b) && offCards(b) && offCrossings(b)) ??
        tried.find((b) => offLabels(b) && offCards(b)) ??
        tried
          .filter(offLabels)
          .sort((a, b) => onCards(a) - onCards(b))
          .at(0)
      const box = free ?? boxAt(at)
      placed.push(box)
      at = { x: box.x + size.width / 2, y: box.y + size.height / 2 }
    }
    const size = line.label ? labelSize(line.label) : { width: 0, height: 0 }
    const xs = [
      ...route.points.map((p) => p.x),
      at.x - size.width / 2,
      at.x + size.width / 2,
    ]
    const ys = [
      ...route.points.map((p) => p.y),
      at.y - size.height / 2,
      at.y + size.height / 2,
    ]
    drawn.set(line.id, {
      path: pathOf(route, jumps[i]),
      labelX: at.x,
      labelY: at.y,
      extent: {
        id: line.id,
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
      },
    })
  }
  return drawn
}
