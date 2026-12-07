import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  type Edge,
  MiniMap,
  type NodeMouseHandler,
  type OnBeforeDelete,
  ReactFlow,
  type ReactFlowInstance,
} from "@xyflow/react"
import { XIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import type { Model, ViewDetail } from "@/api/types"
import { Button } from "@/components/ui/button"
import { CanvasToolbar } from "./CanvasToolbar"
import { addableElements } from "./choices"
import { CardNode } from "./ElementCard"
import { FRAME_HEADER_ATTRIBUTE, FrameNode } from "./FrameNode"
import { buildGraph, type CanvasNode, type LineEdgeData } from "./graph"
import { Notice } from "./Notice"
import { useViewMutations } from "./queries"
import { type LineData, RelationshipLine } from "./RelationshipLine"
import { useCardDrag } from "./useCardDrag"
import type { OnView } from "./useViews"

const nodeTypes = { card: CardNode, frame: FrameNode }
const edgeTypes = { line: RelationshipLine }
const FIT = { padding: 48, maxZoom: 1 }

type LineEdge = Edge<LineData, "line">

/**
 * A view drawn on React Flow: its cards, the frames around them and its lines, with the
 * toolbar, the notice and any refusal above. Dragging and the canvas's own selection of
 * several cards live in `useCardDrag`. What is selected for the details pane comes from the
 * address and goes back to it through `select`.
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
  const [flow, setFlow] = useState<ReactFlowInstance<
    CanvasNode,
    LineEdge
  > | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const fitOnNextView = useRef(false)

  const graph = useMemo(() => buildGraph(view, model), [view, model])
  const focus = on.type === "element" ? on.id : null
  const pickedLine =
    on.type === "relationship" || on.type === "line"
      ? `${on.type}:${on.id}`
      : null

  const refused = (error: unknown) =>
    setRefusal(error instanceof Error ? error.message : String(error))

  const drag = useCardDrag({
    workspace,
    view,
    model,
    graph,
    focus,
    focusKey: `${on.type}:${focus ?? ""}`,
    onRefused: refused,
  })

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
      <CanvasToolbar
        addable={addable}
        model={model}
        adding={mutations.place.isPending}
        onAdd={(element) => {
          setRefusal(null)
          mutations.place.mutate(
            { id: view.id, elements: [{ element }] },
            { onError: refused }
          )
        }}
        arranging={mutations.arrange.isPending}
        onArrange={() => {
          setRefusal(null)
          return mutations.arrange.mutateAsync(view.id).then(() => {
            drag.release()
            fitOnNextView.current = true
          }, refused)
        }}
      />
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
          nodes={drag.nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onInit={setFlow}
          onNodesChange={drag.onNodesChange}
          onNodeDragStart={drag.onDragStart}
          onNodeDragStop={(_, __, dropped) => drag.onDragStop(dropped)}
          onSelectionDragStart={drag.onDragStart}
          onSelectionDragStop={(_, dropped) => drag.onDragStop(dropped)}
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
    </div>
  )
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
