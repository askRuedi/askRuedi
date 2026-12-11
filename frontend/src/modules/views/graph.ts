import { namesOf, SHOWN_ON_LINE, shortList } from "../technology/catalogue"
import type { Edge, Node } from "@xyflow/react"

import type {
  Element,
  Model,
  Relationship,
  Side,
  ViewDetail,
  ViewLine,
} from "@/api/types"
import { type PaletteRow, paletteRowOf, tintOf } from "../model/c4Colour"
import { type Anchor, exitSide, handleOf, pointOf, spread } from "./anchors"
import type { FrameNodeData } from "./FrameNode"
import type { Box } from "./frames"
import { type LineToRoute, orthogonal } from "./routes"

/** What a card on the canvas shows. */
export type CardNodeData = {
  element: Element
  /** The colours the card is filled with; none for a deployment element. */
  paletteRow: PaletteRow | null
  /** The class names of the group colour the card is drawn in; none for the default. */
  tint?: string
  width: number
  height: number
}

/** A node on the canvas: a card, or a frame around cards. */
export type CanvasNode =
  Node<CardNodeData, "card"> | Node<FrameNodeData, "frame">

/** What a line on the canvas shows. */
export type LineEdgeData = {
  line: ViewLine
  label: string
  /** The first technologies of a line for one relationship, "gRPC, HTTP/2 +1"; empty without any. */
  technology: string
  /** Label and every technology, for the title. */
  title: string
  /** The relationship, when the line stands for exactly one. */
  single: Relationship | null
  /** The point of each card the line attaches to: its own, or the one it was given. */
  ends: { source: Anchor; target: Anchor }
}

/** The sides of the two ends of a line. */
export type Sides = { sourceSide: Side; targetSide: Side }

/** The middle of one side of a card. */
function middleOf(box: Box, side: Side) {
  return { ...pointOf(box, { side, at: 50 }), side }
}

/** The corners of the route the canvas draws between the middles of two sides. */
function routeOf(source: Box, target: Box, sides: Sides) {
  return orthogonal(
    middleOf(source, sides.sourceSide),
    middleOf(target, sides.targetSide)
  )
}

/** Whether the straight segment from `a` to `b` passes through the inside of `box`. */
function passesThrough(
  a: { x: number; y: number },
  b: { x: number; y: number },
  box: Box
): boolean {
  // Cut the segment down to the box's columns, then to its rows (Liang-Barsky).
  let t0 = 0
  let t1 = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const edges: [number, number][] = [
    [-dx, a.x - box.x],
    [dx, box.x + box.width - a.x],
    [-dy, a.y - box.y],
    [dy, box.y + box.height - a.y],
  ]
  for (const [p, q] of edges) {
    if (p === 0) {
      // Parallel to this edge: through the inside only if strictly within it.
      if (q <= 0) return false
    } else {
      const t = q / p
      if (p < 0) t0 = Math.max(t0, t)
      else t1 = Math.min(t1, t)
    }
  }
  return t0 < t1
}

/** Whether the route the canvas draws for these sides passes through any of the `others`. */
export function routeCrosses(
  source: Box,
  target: Box,
  sides: Sides,
  others: Box[]
): boolean {
  const points = routeOf(source, target, sides)
  return others.some((box) =>
    points.some((p, i) => i > 0 && passesThrough(points[i - 1], p, box))
  )
}

/**
 * The sides a line uses when the view stores none: chosen from where the two cards are, and
 * round the `others` when they stand in the way. Tried in order: the pair by where the cards
 * are; right to right; left to left; the pair on the other axis. The first whose route
 * crosses none of the others wins; when all do, the first.
 */
export function sidesBetween(
  source: Box,
  target: Box,
  others: Box[] = []
): Sides {
  return chooseSides(source, target, others, {})
}

/** The sides by where the cards are: from centre to centre, along the longer distance. */
function facingSides(source: Box, target: Box): Sides {
  // From centre to centre; exactly diagonal counts as vertical.
  const dx = target.x + target.width / 2 - (source.x + source.width / 2)
  const dy = target.y + target.height / 2 - (source.y + source.height / 2)
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy >= 0
      ? { sourceSide: "bottom", targetSide: "top" }
      : { sourceSide: "top", targetSide: "bottom" }
  }
  return dx > 0
    ? { sourceSide: "right", targetSide: "left" }
    : { sourceSide: "left", targetSide: "right" }
}

/** The candidates of `sidesBetween`, in the order they are tried. */
function candidates(source: Box, target: Box): Sides[] {
  const first = facingSides(source, target)
  const dx = target.x + target.width / 2 - (source.x + source.width / 2)
  const dy = target.y + target.height / 2 - (source.y + source.height / 2)
  const vertical = first.sourceSide === "bottom" || first.sourceSide === "top"
  const otherAxis: Sides = vertical
    ? dx > 0
      ? { sourceSide: "right", targetSide: "left" }
      : { sourceSide: "left", targetSide: "right" }
    : dy >= 0
      ? { sourceSide: "bottom", targetSide: "top" }
      : { sourceSide: "top", targetSide: "bottom" }
  return [
    first,
    { sourceSide: "right", targetSide: "right" },
    { sourceSide: "left", targetSide: "left" },
    otherAxis,
  ]
}

/**
 * The sides of a line whose view may store one or both. A stored side wins for its own end:
 * every candidate is tried with that end on the stored side, so the other end still goes
 * round the others where it can. When every route crosses a card, the first candidate stands,
 * which without anything in the way is the stored side and the pair by where the cards are.
 */
function chooseSides(
  source: Box,
  target: Box,
  others: Box[],
  stored: Partial<Sides>
): Sides {
  if (stored.sourceSide && stored.targetSide) {
    return { sourceSide: stored.sourceSide, targetSide: stored.targetSide }
  }
  const tried = candidates(source, target).map((c) => ({
    sourceSide: stored.sourceSide ?? c.sourceSide,
    targetSide: stored.targetSide ?? c.targetSide,
  }))
  return tried.find((c) => !routeCrosses(source, target, c, others)) ?? tried[0]
}

/** Frames lie at the bottom, then the lines, then the cards. */
export const LINE_LAYER = 10
export const CARD_LAYER = 20

/**
 * The cards and lines of a view, for React Flow. A card whose element the model does not
 * have (the two were read at different moments) is left out, and so is every line that ends
 * at it.
 */
export function buildGraph(
  view: ViewDetail,
  model: Model
): { nodes: Node<CardNodeData>[]; edges: Edge<LineEdgeData>[] } {
  const elements = new Map(model.elements.map((e) => [e.id, e]))
  const relationships = new Map(model.relationships.map((r) => [r.id, r]))

  const nodes: Node<CardNodeData>[] = []
  for (const placed of view.elements) {
    const element = elements.get(placed.element)
    if (!element) continue
    nodes.push({
      id: element.id,
      type: "card",
      position: { x: placed.x, y: placed.y },
      width: view.cardWidth,
      height: view.cardHeight,
      zIndex: CARD_LAYER,
      data: {
        element,
        paletteRow: paletteRowOf(model, element),
        tint: tintOf(model, element),
        width: view.cardWidth,
        height: view.cardHeight,
      },
    })
  }

  // Where each card is, to choose the sides of a line the view stores none for.
  const boxes = new Map<string, Box>(
    nodes.map((n) => [
      n.id,
      {
        id: n.id,
        x: n.position.x,
        y: n.position.y,
        width: view.cardWidth,
        height: view.cardHeight,
      },
    ])
  )
  const shown = view.lines.filter(
    (line) => boxes.has(line.source) && boxes.has(line.target)
  )
  // A stored side wins for its own end; the other end takes the chosen one, round the
  // other cards where it can.
  const sides = shown.map((line) =>
    chooseSides(
      boxes.get(line.source)!,
      boxes.get(line.target)!,
      [...boxes.values()].filter(
        (b) => b.id !== line.source && b.id !== line.target
      ),
      {
        sourceSide: line.sourceSide ?? undefined,
        targetSide: line.targetSide ?? undefined,
      }
    )
  )
  const points = pointsOf(shown, sides, boxes)

  const edges: Edge<LineEdgeData>[] = shown.map((line, i) => {
    const single =
      line.relationships.length === 1
        ? (relationships.get(line.relationships[0]) ?? null)
        : null
    const label =
      line.relationships.length === 1
        ? (single?.description ?? "")
        : `${line.relationships.length} relationships`
    const technologies = shortList(single ? namesOf(single) : [], SHOWN_ON_LINE)
    const ends = points[i]
    return {
      id: line.id,
      type: "line",
      source: line.source,
      target: line.target,
      sourceHandle: handleOf(ends.source),
      targetHandle: handleOf(ends.target),
      zIndex: LINE_LAYER,
      // Only a line for one relationship has points of its own to change, or one to delete.
      reconnectable: line.relationships.length === 1,
      deletable: line.relationships.length === 1,
      data: {
        line,
        label,
        technology: technologies.text,
        title: [label, technologies.full && `[${technologies.full}]`]
          .filter(Boolean)
          .join(" "),
        single,
        ends,
      },
    }
  })

  return { nodes, edges }
}

/**
 * The point of each card every line attaches to. An end the view stores a side for keeps
 * its stored point. The other ends of one side of one card share that side's points among
 * them, each its own where the side has enough, in the order of where they lead, so that
 * lines side by side do not cross on their way out.
 */
function pointsOf(
  lines: ViewLine[],
  sides: Sides[],
  boxes: Map<string, Box>
): { source: Anchor; target: Anchor }[] {
  type EndOf = { line: number; end: "source" | "target"; leads: number }
  const taken = new Map<string, number[]>()
  const open = new Map<string, EndOf[]>()
  const out = lines.map((line, i) => ({
    source: { side: sides[i].sourceSide, at: line.sourceAt ?? 50 },
    target: { side: sides[i].targetSide, at: line.targetAt ?? 50 },
  }))
  lines.forEach((line, i) => {
    for (const end of ["source", "target"] as const) {
      const card = end === "source" ? line.source : line.target
      const other = boxes.get(end === "source" ? line.target : line.source)!
      const side = out[i][end].side
      const key = `${card}:${side}`
      const stored = end === "source" ? line.sourceSide : line.targetSide
      if (stored) {
        taken.set(key, [...(taken.get(key) ?? []), out[i][end].at])
      } else {
        const across = side === "top" || side === "bottom"
        open.set(key, [
          ...(open.get(key) ?? []),
          {
            line: i,
            end,
            leads: across
              ? other.x + other.width / 2
              : other.y + other.height / 2,
          },
        ])
      }
    }
  })
  for (const [key, ends] of open) {
    const side = key.slice(key.lastIndexOf(":") + 1) as Side
    ends.sort((a, b) => a.leads - b.leads || a.line - b.line)
    const given = spread(side, ends.length, taken.get(key))
    ends.forEach((e, k) => (out[e.line][e.end].at = given[k]))
  }
  return out
}

/**
 * The lines of the canvas as `drawLines` takes them: each with its two ends where the cards
 * lie now. A line whose card is not among `boxes` is left out.
 */
export function linesToRoute(
  edges: Edge<LineEdgeData>[],
  boxes: Map<string, Box>
): LineToRoute[] {
  return edges.flatMap((edge) => {
    const data = edge.data
    const from = boxes.get(edge.source)
    const to = boxes.get(edge.target)
    if (!data || !from || !to) return []
    const source = pointOf(from, data.ends.source)
    const target = pointOf(to, data.ends.target)
    return [
      {
        id: edge.id,
        source: { ...source, side: exitSide(data.ends.source, source, target) },
        target: { ...target, side: exitSide(data.ends.target, target, source) },
        routing: data.line.routing,
        label: [data.label, data.technology && `[${data.technology}]`]
          .filter(Boolean)
          .join(" "),
      },
    ]
  })
}
