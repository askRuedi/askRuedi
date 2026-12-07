import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  type NodeMouseHandler,
  Panel,
  ReactFlow,
} from "@xyflow/react"
import { useMemo } from "react"

import type { Model, ViewDetail } from "@/api/types"
import { toneOf } from "../model/tone"
import { CardNode } from "./ElementCard"
import {
  FRAME_HEADER_ATTRIBUTE,
  FrameNode,
  type FrameNodeData,
} from "./FrameNode"
import { framesOf } from "./frames"
import { buildGraph, type CardNodeData, type LineEdgeData } from "./graph"
import { Legend } from "./Legend"
import { type LineData, RelationshipLine } from "./RelationshipLine"
import type { OnView } from "./useViews"

const nodeTypes = { card: CardNode, frame: FrameNode }
const edgeTypes = { line: RelationshipLine }

type CanvasNode = Node<CardNodeData, "card"> | Node<FrameNodeData, "frame">

/**
 * A view drawn on React Flow: its cards, the frames around them and its lines. Read only for
 * now. What is selected comes from the address and goes back to it through `select`. Mount
 * it with the view's id as its key: it fits the view once, when it is opened.
 */
export function Canvas({
  view,
  model,
  on,
  select,
}: {
  view: ViewDetail
  model: Model
  on: OnView
  select: (on: OnView) => void
}) {
  const graph = useMemo(() => buildGraph(view, model), [view, model])
  const focus = on.type === "element" ? on.id : null

  const nodes = useMemo<CanvasNode[]>(() => {
    const elements = new Map(model.elements.map((e) => [e.id, e]))
    const cards = graph.nodes.map((n) => ({
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      width: n.data.width,
      height: n.data.height,
    }))
    const frames = framesOf(cards, model).flatMap((frame) => {
      const element = elements.get(frame.elementId)
      if (!element) return []
      const node: Node<FrameNodeData, "frame"> = {
        id: frame.id,
        type: "frame",
        position: { x: frame.x, y: frame.y },
        width: frame.width,
        height: frame.height,
        zIndex: frame.depth,
        selected: focus === frame.elementId,
        data: { element, tone: toneOf(model, element) },
      }
      return [node]
    })
    const cardNodes = graph.nodes.map((n): Node<CardNodeData, "card"> => ({
      ...n,
      type: "card",
      selected: n.id === focus,
    }))
    return [...frames, ...cardNodes]
  }, [graph, model, focus])

  const edges = useMemo<Edge<LineData, "line">[]>(
    () =>
      graph.edges.map((edge) => {
        const data = edge.data!
        return {
          ...edge,
          type: "line",
          selected: isSelected(on, data),
          data: {
            ...data,
            touching:
              focus !== null &&
              (edge.source === focus || edge.target === focus),
            onPick: () => select(lineSelection(data)),
          },
        }
      }),
    [graph, on, focus, select]
  )

  const onNodeClick: NodeMouseHandler<CanvasNode> = (event, node) => {
    if (node.type === "card") {
      select({ type: "element", id: node.id })
    } else if (
      (event.target as HTMLElement).closest(`[${FRAME_HEADER_ATTRIBUTE}]`)
    ) {
      select({ type: "element", id: node.data.element.id })
    } else {
      select({ type: "nothing" })
    }
  }

  return (
    <div className="h-full w-full">
      <ReactFlow<CanvasNode, Edge<LineData, "line">>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        edgesReconnectable={false}
        connectionMode={ConnectionMode.Loose}
        zIndexMode="manual"
        deleteKeyCode={null}
        onNodeClick={onNodeClick}
        onEdgeClick={(_, edge) => edge.data?.onPick()}
        onPaneClick={() => select({ type: "nothing" })}
        fitView
        fitViewOptions={{ padding: 48, maxZoom: 1 }}
        minZoom={0.15}
        maxZoom={2.5}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={18}
          size={1}
          color="var(--canvas-dot)"
        />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap<CanvasNode>
          pannable
          zoomable
          position="bottom-right"
          nodeColor={minimapColor}
        />
        <Panel position="top-left">
          <Legend />
        </Panel>
      </ReactFlow>
    </div>
  )
}

/** A line selects its relationship when it stands for one, else itself. */
function lineSelection(data: LineEdgeData): OnView {
  return data.single
    ? { type: "relationship", id: data.single.id }
    : { type: "line", id: data.line.id }
}

function isSelected(on: OnView, data: LineEdgeData): boolean {
  if (on.type === "relationship") return data.single?.id === on.id
  if (on.type === "line") return data.line.id === on.id
  return false
}

/** Cards in the minimap take their tone; frames stay in the background. */
function minimapColor(node: CanvasNode): string {
  if (node.type === "frame") return "var(--muted)"
  return node.data.tone === "neutral"
    ? "var(--muted-foreground)"
    : `var(--${node.data.tone})`
}
