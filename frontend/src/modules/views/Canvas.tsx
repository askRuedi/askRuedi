import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  type NodeMouseHandler,
  type OnBeforeDelete,
  type OnNodesChange,
  ReactFlow,
  type ReactFlowInstance,
} from "@xyflow/react"
import { LayoutGridIcon, XIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import type { Model, ViewDetail } from "@/api/types"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { toneOf } from "../model/tone"
import { AddElement } from "./AddElement"
import { addableElements, movesOf } from "./choices"
import { CardNode } from "./ElementCard"
import {
  FRAME_HEADER_ATTRIBUTE,
  FrameNode,
  type FrameNodeData,
} from "./FrameNode"
import { type Frame, framesOf } from "./frames"
import { buildGraph, type CardNodeData, type LineEdgeData } from "./graph"
import { Legend } from "./Legend"
import { Notice } from "./Notice"
import { useMoveQueue, useViewMutations } from "./queries"
import { type LineData, RelationshipLine } from "./RelationshipLine"
import type { OnView } from "./useViews"

const nodeTypes = { card: CardNode, frame: FrameNode }
// Every node is given its size, and React Flow 13 reads it from `measured`: dragging needs it.
const edgeTypes = { line: RelationshipLine }
const FIT = { padding: 48, maxZoom: 1 }

type CanvasNode = Node<CardNodeData, "card"> | Node<FrameNodeData, "frame">
type LineEdge = Edge<LineData, "line">
type XY = { x: number; y: number }

/** Where every card and frame was when a drag began. */
type DragStart = { cards: Map<string, XY>; frames: Map<string, Frame> }

/**
 * A view drawn on React Flow: its cards, the frames around them and its lines, with the
 * toolbar and the notice above. Cards can be dragged, alone, several at once or by their
 * frame's header; each drop is saved. What is selected for the details pane comes from the
 * address and goes back to it through `select`; selecting several cards is the canvas's own.
 * Mount it with the view's id as its key: it fits the view once, when it is opened.
 */
export function Canvas({
  workspace,
  view,
  model,
  on,
  select,
}: {
  workspace: string
  view: ViewDetail
  model: Model
  on: OnView
  select: (on: OnView) => void
}) {
  const mutations = useViewMutations(workspace)
  const sendMoves = useMoveQueue(workspace, view.id)
  const [flow, setFlow] = useState<ReactFlowInstance<
    CanvasNode,
    LineEdge
  > | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const fitOnNextView = useRef(false)
  const dragStart = useRef<DragStart | null>(null)

  const graph = useMemo(() => buildGraph(view, model), [view, model])
  const focus = on.type === "element" ? on.id : null
  const pickedLine =
    on.type === "relationship" || on.type === "line"
      ? `${on.type}:${on.id}`
      : null

  // Positions the canvas holds for cards being dragged, or dropped and not yet answered.
  // Each goes once the server's view has the card there, or no longer has the card.
  const [held, setHeld] = useState<Map<string, XY>>(() => new Map())
  const [seenView, setSeenView] = useState(view)
  if (seenView !== view) {
    setSeenView(view)
    setHeld((prev) => stillHeld(prev, view))
  }

  // The cards selected on the canvas. A new address selects its card alone, unless that
  // card is already among them (it was just clicked with the others).
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(focus ? [focus] : [])
  )
  const focusKey = `${on.type}:${focus ?? ""}`
  const [seenFocus, setSeenFocus] = useState(focusKey)
  if (seenFocus !== focusKey) {
    setSeenFocus(focusKey)
    if (!(focus && picked.has(focus))) setPicked(new Set(focus ? [focus] : []))
  }

  const cards = useMemo(
    () =>
      graph.nodes.map((n) => ({
        id: n.id,
        ...(held.get(n.id) ?? n.position),
        width: n.data.width,
        height: n.data.height,
      })),
    [graph, held]
  )
  const frames = useMemo(() => framesOf(cards, model), [cards, model])

  const nodes = useMemo<CanvasNode[]>(() => {
    const elements = new Map(model.elements.map((e) => [e.id, e]))
    const frameNodes = frames.flatMap((frame) => {
      const element = elements.get(frame.elementId)
      if (!element) return []
      const node: Node<FrameNodeData, "frame"> = {
        id: frame.id,
        type: "frame",
        position: { x: frame.x, y: frame.y },
        width: frame.width,
        height: frame.height,
        measured: { width: frame.width, height: frame.height },
        zIndex: frame.depth,
        dragHandle: `[${FRAME_HEADER_ATTRIBUTE}]`,
        selectable: false,
        deletable: false,
        data: {
          element,
          tone: toneOf(model, element),
          focused: focus === frame.elementId,
        },
      }
      return [node]
    })
    const cardNodes = graph.nodes.map((n): Node<CardNodeData, "card"> => ({
      ...n,
      type: "card",
      position: held.get(n.id) ?? n.position,
      measured: { width: n.data.width, height: n.data.height },
      selected: picked.has(n.id),
    }))
    return [...frameNodes, ...cardNodes]
  }, [graph, frames, model, held, picked, focus])

  const edges = useMemo<LineEdge[]>(
    () =>
      graph.edges.map((edge) => {
        const data = edge.data!
        return {
          ...edge,
          type: "line",
          deletable: false,
          selected: lineKeys(data).includes(pickedLine ?? ""),
          data: {
            ...data,
            touching:
              focus !== null &&
              (edge.source === focus || edge.target === focus),
            onPick: () => select(lineSelection(data)),
          },
        }
      }),
    [graph, pickedLine, focus, select]
  )

  // After Arrange, the view is fitted once its new places are drawn.
  useEffect(() => {
    if (fitOnNextView.current && flow) {
      fitOnNextView.current = false
      void flow.fitView(FIT)
    }
  }, [view, flow])

  const refused = (error: unknown) =>
    setRefusal(error instanceof Error ? error.message : String(error))

  const onNodesChange: OnNodesChange<CanvasNode> = (changes) => {
    const selects = changes.getByType("select")
    if (selects.length > 0) {
      setPicked((prev) => {
        const next = new Set(prev)
        for (const c of selects) {
          if (c.selected) next.add(c.id)
          else next.delete(c.id)
        }
        return next
      })
    }
    const moved = new Map<string, XY>()
    const byFrame = new Set<string>()
    for (const c of changes.getByType("position")) {
      const frame = frames.find((f) => f.id === c.id)
      if (!frame || !c.position) continue
      // A frame carries its members: each moves as far as the frame did.
      const dx = c.position.x - frame.x
      const dy = c.position.y - frame.y
      for (const card of cards.filter((k) => frame.members.includes(k.id))) {
        moved.set(card.id, { x: card.x + dx, y: card.y + dy })
        byFrame.add(card.id)
      }
    }
    for (const c of changes.getByType("position")) {
      if (c.position && !byFrame.has(c.id) && !c.id.startsWith("frame:")) {
        moved.set(c.id, c.position)
      }
    }
    if (moved.size > 0) setHeld((prev) => new Map([...prev, ...moved]))
  }

  const onDragStart = () => {
    dragStart.current = {
      cards: new Map(cards.map((c) => [c.id, { x: c.x, y: c.y }])),
      frames: new Map(frames.map((f) => [f.id, f])),
    }
  }

  // The dropped nodes are where React Flow left them; a frame stands for its members.
  const onDragStop = (dropped: CanvasNode[]) => {
    const start = dragStart.current
    dragStart.current = null
    if (!start) return
    const after = new Map<string, XY>()
    for (const node of dropped) {
      const frame = start.frames.get(node.id)
      if (!frame) continue
      for (const id of frame.members) {
        const was = start.cards.get(id)
        if (!was) continue
        after.set(id, {
          x: was.x + node.position.x - frame.x,
          y: was.y + node.position.y - frame.y,
        })
      }
    }
    for (const node of dropped) {
      if (node.type === "card" && !after.has(node.id)) {
        after.set(node.id, node.position)
      }
    }
    const moves = movesOf(
      start.cards,
      [...after].map(([id, at]) => ({ id, ...at }))
    )
    // The cards stay where they were dropped, in whole pixels, until the server agrees.
    setHeld((prev) => {
      const next = new Map(prev)
      for (const [id, at] of after) {
        next.set(id, { x: Math.round(at.x), y: Math.round(at.y) })
      }
      return stillHeld(next, view)
    })
    if (moves.length === 0) return
    sendMoves(moves).catch((error: unknown) => {
      refused(error)
      setHeld((prev) => {
        const next = new Map(prev)
        for (const move of moves) next.delete(move.element)
        return next
      })
    })
  }

  // Delete or Backspace takes the selected cards off the view; React Flow removes nothing
  // itself. The scope of a system context cannot go: the others do, and the refusal shows.
  const onBeforeDelete: OnBeforeDelete<CanvasNode, LineEdge> = async ({
    nodes: chosen,
  }) => {
    const ids = chosen.filter((n) => n.type === "card").map((n) => n.id)
    if (ids.length > 0) removeCards(ids)
    return false
  }

  const removeCards = (ids: string[]) => {
    setRefusal(null)
    const removed = (gone: string[]) => {
      if (focus && gone.includes(focus)) select({ type: "nothing" })
    }
    mutations.removeElements.mutate(
      { id: view.id, ids },
      {
        onSuccess: () => removed(ids),
        onError: (error) => {
          refused(error)
          // Only the scope of a system context is refused this way; without it, try again.
          const others = ids.filter((id) => id !== view.scope)
          const scopeRefused =
            view.kind === "system_context" && others.length < ids.length
          if (!scopeRefused || others.length === 0) return
          mutations.removeElements.mutate(
            { id: view.id, ids: others },
            { onSuccess: () => removed(others), onError: refused }
          )
        },
      }
    )
  }

  const addable = useMemo(() => addableElements(view, model), [view, model])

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
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <Legend />
        <div className="ml-auto flex items-center gap-2">
          <AddElement
            elements={addable}
            model={model}
            disabled={mutations.place.isPending}
            onAdd={(element) => {
              setRefusal(null)
              mutations.place.mutate(
                { id: view.id, elements: [{ element }] },
                { onError: refused }
              )
            }}
          />
          <Button variant="outline" size="sm" onClick={() => setAsking(true)}>
            <LayoutGridIcon data-icon="inline-start" />
            Arrange
          </Button>
        </div>
      </div>
      <Notice
        view={view}
        model={model}
        pending={mutations.catchUp.isPending}
        onCatchUp={(body) => {
          setRefusal(null)
          mutations.catchUp.mutate({ id: view.id, body }, { onError: refused })
        }}
      />
      {refusal ? (
        <div
          role="alert"
          className="flex items-center gap-2 border-b bg-destructive/10 px-3 py-1.5 text-sm text-destructive"
        >
          <p className="min-w-0 flex-1">{refusal}</p>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Dismiss"
            onClick={() => setRefusal(null)}
          >
            <XIcon />
          </Button>
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <ReactFlow<CanvasNode, LineEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onInit={setFlow}
          onNodesChange={onNodesChange}
          onNodeDragStart={onDragStart}
          onNodeDragStop={(_, __, dropped) => onDragStop(dropped)}
          onSelectionDragStart={onDragStart}
          onSelectionDragStop={(_, dropped) => onDragStop(dropped)}
          onBeforeDelete={onBeforeDelete}
          deleteKeyCode={["Delete", "Backspace"]}
          // Arrow keys would move cards without a drop to save them.
          disableKeyboardA11y
          nodesConnectable={false}
          edgesReconnectable={false}
          connectionMode={ConnectionMode.Loose}
          zIndexMode="manual"
          onNodeClick={onNodeClick}
          onEdgeClick={(_, edge) => edge.data?.onPick()}
          onPaneClick={() => select({ type: "nothing" })}
          fitView
          fitViewOptions={FIT}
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
        </ReactFlow>
      </div>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arrange this view again?</AlertDialogTitle>
            <AlertDialogDescription>
              Every card is placed anew. The arrangement made by hand is lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutations.arrange.isPending}>
              Cancel
            </AlertDialogCancel>
            <Button
              disabled={mutations.arrange.isPending}
              onClick={() => {
                setRefusal(null)
                mutations.arrange.mutate(view.id, {
                  onSuccess: () => {
                    setAsking(false)
                    if (held.size > 0) setHeld(new Map())
                    fitOnNextView.current = true
                  },
                  onError: (error) => {
                    setAsking(false)
                    refused(error)
                  },
                })
              }}
            >
              Arrange
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** The held positions the server's view does not yet agree with, of cards still on it. */
function stillHeld(held: Map<string, XY>, view: ViewDetail): Map<string, XY> {
  if (held.size === 0) return held
  const saved = new Map(view.elements.map((e) => [e.element, e]))
  const next = new Map<string, XY>()
  for (const [id, at] of held) {
    const was = saved.get(id)
    if (was && (was.x !== at.x || was.y !== at.y)) next.set(id, at)
  }
  return next
}

/** A line selects its relationship when it stands for one, else itself. */
function lineSelection(data: LineEdgeData): OnView {
  return data.single
    ? { type: "relationship", id: data.single.id }
    : { type: "line", id: data.line.id }
}

/** The address keys that select this line: `relationship:<id>` or `line:<id>`. */
function lineKeys(data: LineEdgeData): string[] {
  return [
    `line:${data.line.id}`,
    ...(data.single ? [`relationship:${data.single.id}`] : []),
  ]
}

/** Cards in the minimap take their tone; frames stay in the background. */
function minimapColor(node: CanvasNode): string {
  if (node.type === "frame") return "var(--muted)"
  return node.data.tone === "neutral"
    ? "var(--muted-foreground)"
    : `var(--${node.data.tone})`
}
