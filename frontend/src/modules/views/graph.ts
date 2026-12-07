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

  const onView = new Set(nodes.map((n) => n.id))
  const edges: Edge<LineEdgeData>[] = view.lines
    .filter((line) => onView.has(line.source) && onView.has(line.target))
    .map((line) => {
      const single =
        line.relationships.length === 1
          ? (relationships.get(line.relationships[0]) ?? null)
          : null
      const label =
        line.relationships.length === 1
          ? (single?.description ?? "")
          : `${line.relationships.length} relationships`
      return {
        id: line.id,
        type: "line",
        source: line.source,
        target: line.target,
        sourceHandle: HANDLE[line.sourceSide ?? "bottom"],
        targetHandle: HANDLE[line.targetSide ?? "top"],
        zIndex: LINE_LAYER,
        // Only a line for one relationship has sides of its own to change, or one to delete.
        reconnectable: line.relationships.length === 1,
        deletable: line.relationships.length === 1,
        data: { line, label, single },
      }
    })

  return { nodes, edges }
}
