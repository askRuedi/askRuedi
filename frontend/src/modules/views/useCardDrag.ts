import type { Node, OnNodesChange } from "@xyflow/react"
import { useMemo, useRef, useState } from "react"

import type { Model, ViewDetail } from "@/api/types"
import { movesOf } from "./choices"
import { FRAME_HEADER_ATTRIBUTE, type FrameNodeData } from "./FrameNode"
import { type Frame, framesOf } from "./frames"
import type { CanvasNode, CardNodeData } from "./graph"
import { useMoveQueue } from "./queries"

type XY = { x: number; y: number }

/** Where every card and frame was when a drag began. */
type DragStart = { cards: Map<string, XY>; frames: Map<string, Frame> }

/**
 * The canvas's cards and frames as React Flow draws and drags them. Cards can be dragged
 * alone, several at once, or by their frame's header, which carries its members; each drop
 * goes to the move queue. While a drag is on, or its move is unanswered, the canvas keeps
 * the cards' positions itself; the server's view takes over once it agrees. The cards
 * selected on the canvas are kept here too: a new `focus` from the address selects its card
 * alone, unless that card is already among them (it was just clicked with the others).
 */
export function useCardDrag({
  workspace,
  view,
  model,
  graph,
  focus,
  focusKey,
  onRefused,
  onMoved,
}: {
  workspace: string
  view: ViewDetail
  model: Model
  graph: { nodes: Node<CardNodeData>[] }
  /** The element the address selects, or null. */
  focus: string | null
  /** Changes whenever the address selects something else. */
  focusKey: string
  /** A move the server refused. */
  onRefused: (error: unknown) => void
  /** A move the server stored: the view as it was before and as it is now. */
  onMoved: (before: ViewDetail | undefined, after: ViewDetail) => void
}): {
  nodes: CanvasNode[]
  onNodesChange: OnNodesChange<CanvasNode>
  onDragStart: () => void
  onDragStop: (dropped: CanvasNode[]) => void
  /** Lets go of every held position, so the server's view shows as it is (after Arrange). */
  release: () => void
  /** A move is on its way to the server. */
  saving: boolean
} {
  const [sending, setSending] = useState(0)
  const sendMoves = useMoveQueue(workspace, view.id)
  const dragStart = useRef<DragStart | null>(null)

  // Positions the canvas holds for cards being dragged, or dropped and not yet answered.
  // Each goes once the server's view has the card there, or no longer has the card.
  const [held, setHeld] = useState<Map<string, XY>>(() => new Map())
  const [seenView, setSeenView] = useState(view)
  if (seenView !== view) {
    setSeenView(view)
    setHeld((prev) => stillHeld(prev, view))
  }

  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(focus ? [focus] : [])
  )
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

  // Every node is given its size, and React Flow 13 reads it from `measured`: dragging needs it.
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
    setSending((n) => n + 1)
    sendMoves(moves)
      .then(
        ({ before, after }) => onMoved(before, after),
        (error: unknown) => {
          onRefused(error)
          setHeld((prev) => {
            const next = new Map(prev)
            for (const move of moves) next.delete(move.element)
            return next
          })
        }
      )
      .finally(() => setSending((n) => n - 1))
  }

  const release = () => {
    if (held.size > 0) setHeld(new Map())
  }

  return {
    nodes,
    onNodesChange,
    onDragStart,
    onDragStop,
    release,
    saving: sending > 0,
  }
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
