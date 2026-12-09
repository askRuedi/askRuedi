import {
  namesOf,
  SHOWN_ON_LINE,
  shortList,
} from "../technology/catalogue"
import {
  type Edge,
  getSmoothStepPath,
  type Node,
  Position,
} from "@xyflow/react"

import type {
  Element,
  Model,
  Relationship,
  Side,
  ViewDetail,
  ViewLine,
} from "@/api/types"
import { type PaletteRow, paletteRowOf, tintOf } from "../model/c4Colour"
import type { FrameNodeData } from "./FrameNode"
import type { Box } from "./frames"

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
}

/** The id of the handle on each side of a card. */
export const HANDLE: Record<Side, string> = {
  top: "t",
  right: "r",
  bottom: "b",
  left: "l",
}

/** How far a line runs straight out of a card before it turns; `RelationshipLine` draws with it. */
export const LINE_OFFSET = 24

/** The sides of the two ends of a line. */
export type Sides = { sourceSide: Side; targetSide: Side }

const POSITION: Record<Side, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
}

/** The middle of one side of a card: where its connection point on that side is. */
function pointOn(box: Box, side: Side): { x: number; y: number } {
  switch (side) {
    case "top":
      return { x: box.x + box.width / 2, y: box.y }
    case "bottom":
      return { x: box.x + box.width / 2, y: box.y + box.height }
    case "left":
      return { x: box.x, y: box.y + box.height / 2 }
    case "right":
      return { x: box.x + box.width, y: box.y + box.height / 2 }
  }
}

/**
 * The corners of the route the canvas draws between two sides: React Flow's own smooth-step
 * path, as `RelationshipLine` asks for it, with square corners so that it is only straight
 * segments. (Rounded corners only cut inside these.)
 */
function routeOf(source: Box, target: Box, sides: Sides) {
  const from = pointOn(source, sides.sourceSide)
  const to = pointOn(target, sides.targetSide)
  const [path] = getSmoothStepPath({
    sourceX: from.x,
    sourceY: from.y,
    sourcePosition: POSITION[sides.sourceSide],
    targetX: to.x,
    targetY: to.y,
    targetPosition: POSITION[sides.targetSide],
    borderRadius: 0,
    offset: LINE_OFFSET,
  })
  // With no rounding every command of the path ends on a corner of the route.
  const numbers = (path.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number)
  const points: { x: number; y: number }[] = []
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    const point = { x: numbers[i], y: numbers[i + 1] }
    const last = points[points.length - 1]
    if (!last || last.x !== point.x || last.y !== point.y) points.push(point)
  }
  return points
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
  const edges: Edge<LineEdgeData>[] = view.lines
    .filter((line) => boxes.has(line.source) && boxes.has(line.target))
    .map((line) => {
      const single =
        line.relationships.length === 1
          ? (relationships.get(line.relationships[0]) ?? null)
          : null
      const label =
        line.relationships.length === 1
          ? (single?.description ?? "")
          : `${line.relationships.length} relationships`
      const technologies = shortList(
        single ? namesOf(single) : [],
        SHOWN_ON_LINE
      )
      // A stored side wins for its own end; the other end takes the chosen one, round the
      // other cards where it can.
      const sides = chooseSides(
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
      return {
        id: line.id,
        type: "line",
        source: line.source,
        target: line.target,
        sourceHandle: HANDLE[sides.sourceSide],
        targetHandle: HANDLE[sides.targetSide],
        zIndex: LINE_LAYER,
        // Only a line for one relationship has sides of its own to change, or one to delete.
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
        },
      }
    })

  return { nodes, edges }
}
