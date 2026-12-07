import type { Edge, Node } from "@xyflow/react"

import type {
  Element,
  Model,
  Relationship,
  Side,
  ViewDetail,
  ViewLine,
} from "@/api/types"
import { type Tone, toneOf } from "../model/tone"
import type { FrameNodeData } from "./FrameNode"
import type { Box } from "./frames"

/** What a card on the canvas shows. */
export type CardNodeData = {
  element: Element
  tone: Tone
  /** Drawn with a dashed border: anything external, a person included. */
  dashed: boolean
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

/** The sides a line uses when the view stores none: chosen from where the two cards are. */
export function sidesBetween(
  source: Box,
  target: Box
): { sourceSide: Side; targetSide: Side } {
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
    const tone = toneOf(model, element)
    nodes.push({
      id: element.id,
      type: "card",
      position: { x: placed.x, y: placed.y },
      width: view.cardWidth,
      height: view.cardHeight,
      zIndex: CARD_LAYER,
      data: {
        element,
        tone,
        // Anything external: an external person, or software in an external system.
        dashed: tone === "external" || element.external === true,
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
      // A stored side wins for its own end; the other end takes the chosen one.
      const chosen = sidesBetween(
        boxes.get(line.source)!,
        boxes.get(line.target)!
      )
      return {
        id: line.id,
        type: "line",
        source: line.source,
        target: line.target,
        sourceHandle: HANDLE[line.sourceSide ?? chosen.sourceSide],
        targetHandle: HANDLE[line.targetSide ?? chosen.targetSide],
        zIndex: LINE_LAYER,
        // Only a line for one relationship has sides of its own to change, or one to delete.
        reconnectable: line.relationships.length === 1,
        deletable: line.relationships.length === 1,
        data: { line, label, single },
      }
    })

  return { nodes, edges }
}
