import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  type Edge,
  type EdgeMouseHandler,
  MiniMap,
  type NodeMouseHandler,
  type OnBeforeDelete,
  ReactFlow,
  type ReactFlowInstance,
} from "@xyflow/react"
import { MaximizeIcon, MinimizeIcon, SettingsIcon, XIcon } from "lucide-react"
import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useNavigate } from "react-router-dom"

import { isApiError } from "@/api/client"
import type { Model, Relationship, View, ViewDetail } from "@/api/types"
import { ConfirmDelete } from "@/app/ConfirmDelete"
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useShellLayout } from "@/shell/layout"
import { modulePath } from "@/shell/module"
import { PALETTE } from "../model/c4Colour"
import { labelOf } from "../model/kinds"
import { useRelationshipMutations } from "../model/queries"
import { copyText } from "../model/reference"
import {
  CardMenu,
  type MenuAt,
  referenceOfCard,
  referenceOfRelationship,
} from "./CardMenu"
import { CanvasToolbar } from "./CanvasToolbar"
import { addableElements, samePlaces } from "./choices"
import { CardNode } from "./ElementCard"
import { FRAME_HEADER_ATTRIBUTE, FrameNode } from "./FrameNode"
import {
  buildGraph,
  type CanvasNode,
  LINE_LAYER,
  type LineEdgeData,
} from "./graph"
import { Notice } from "./Notice"
import { useViewMutations } from "./queries"
import { type LineData, RelationshipLine } from "./RelationshipLine"
import { deeperViews, zoomLabel } from "./zoom"
import { ZoomContext, useZoomIn } from "./ZoomIn"
import { useCardDrag } from "./useCardDrag"
import { useConnect } from "./useConnect"
import type { OnView } from "./useViews"
import { removableFromView, ViewDetails } from "./ViewDetails"
import { ViewForm } from "./ViewForm"
import { IconAction, ViewHeader } from "./ViewHeader"
import { SidePanel } from "./SidePanel"
import { ZoomControls } from "./ZoomControls"

const nodeTypes = { card: CardNode, frame: FrameNode }
const edgeTypes = { line: RelationshipLine }
/** The minimap's size, and the margin React Flow gives it and the zoom buttons. */
const MINIMAP = { width: 132, height: 92 }
const PANEL_MARGIN = 15
/** The height of the zoom buttons, with their border. */
const CONTROLS_HEIGHT = 34
/** Room between the view and the edge of the canvas, or the minimap and the buttons. */
const ROOM = 24
/**
 * A fit keeps free the strip the minimap lies on (bottom right) and the row of the zoom
 * buttons (bottom left), so no card is under either once a view is fitted.
 */
const FIT = {
  padding: {
    top: ROOM,
    bottom: PANEL_MARGIN + CONTROLS_HEIGHT + ROOM / 2,
    left: ROOM,
    right: PANEL_MARGIN + MINIMAP.width + ROOM / 2,
  },
  maxZoom: 1,
}

type LineEdge = Edge<LineData, "line">

/** The keys that take the selected cards off the view, or delete the selected relationship. */
const DELETE_KEYS = ["Delete", "Backspace"]
/** Where a key press is typing, as React Flow tells: fields, and what is marked `nokey`. */
const TYPING = "input, textarea, select, [contenteditable], .nokey"

/**
 * A view drawn on React Flow: its cards, the frames around them and its lines, with the
 * toolbar, the notice and any refusal above, and the right-click menus. Dragging and the
 * canvas's own selection of several cards live in `useCardDrag`; drawing and reattaching
 * lines in `useConnect`. What is selected for the details pane comes from the address and
 * goes back to it through `select`.
 * Mount it with the view's id as its key: it fits the view once, when it is opened.
 */
export function Canvas({
  workspace,
  workspaceName,
  view,
  model,
  on,
  select,
  onDeleted,
}: {
  workspace: string
  /** The workspace by name: what a landscape is about. */
  workspaceName: string
  view: ViewDetail
  model: Model
  on: OnView
  select: (on: OnView) => void
  /** The view was deleted: there is nothing left to show here. */
  onDeleted: () => void
}) {
  const shell = useShellLayout()
  const [settings, setSettings] = useState(false)
  const mutations = useViewMutations(workspace)
  const relationships = useRelationshipMutations(workspace)
  const navigate = useNavigate()
  const zoom = useZoomIn(workspace)
  const [flow, setFlow] = useState<ReactFlowInstance<
    CanvasNode,
    LineEdge
  > | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [menu, setMenu] = useState<MenuAt | null>(null)
  // The relationship whose deletion waits for the person to confirm it.
  const [deleting, setDeleting] = useState<Relationship | null>(null)
  // Arrange's answer, until the canvas has fitted it; `fitAsked` draws the canvas again once
  // it is set, so an answer equal to what is shown is fitted too.
  const fitAfter = useRef<ViewDetail | null>(null)
  const [fitAsked, setFitAsked] = useState(0)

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

  const lines = useConnect({
    workspace,
    view,
    model,
    select,
    onRefused: refused,
    onStart: () => setRefusal(null),
  })

  // A right-click on a line for one relationship selects it and opens its menu.
  const cancelConnect = lines.cancel
  const openLineMenu = useCallback(
    (event: MouseEvent, data: LineEdgeData) => {
      event.preventDefault()
      if (!data.single) return
      cancelConnect()
      select(lineSelection(data))
      setMenu({
        type: "line",
        x: event.clientX,
        y: event.clientY,
        relationship: data.single,
      })
    },
    [cancelConnect, select]
  )

  const edges = useMemo<LineEdge[]>(
    () =>
      graph.edges.map((edge) => {
        const data = edge.data!
        const selected = lineKeys(data).includes(pickedLine ?? "")
        return {
          ...edge,
          type: "line",
          selected,
          // The selected line lies above the others, so its grips can be taken where lines meet.
          zIndex: selected ? LINE_LAYER + 1 : LINE_LAYER,
          data: {
            ...data,
            touching:
              focus !== null &&
              (edge.source === focus || edge.target === focus),
            onPick: () => select(lineSelection(data)),
            onMenu: (event: MouseEvent) => openLineMenu(event, data),
          },
        }
      }),
    [graph, pickedLine, focus, select, openLineMenu]
  )

  // After Arrange, the view is fitted once, as soon as the answer's places are drawn.
  useEffect(() => {
    const answer = fitAfter.current
    if (!answer || !flow || !samePlaces(view, answer)) return
    fitAfter.current = null
    void flow.fitView(FIT)
  }, [view, flow, fitAsked])

  // Delete or Backspace, pressed on the canvas itself (a card, a line, the pane), takes the
  // selected cards off the view; anywhere else on the page (the list, the details pane, a
  // popover or a dialog) it does nothing here. React Flow's own key handler, which listens
  // on the whole document, is off.
  const onCanvasKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (!flow || !DELETE_KEYS.includes(event.key)) return
    // Events from portals bubble through React, not through the canvas element.
    if (!event.currentTarget.contains(target) || target.closest(TYPING)) return
    event.preventDefault()
    void flow.deleteElements({
      nodes: flow.getNodes().filter((n) => n.selected),
      edges: flow.getEdges().filter((e) => e.selected),
    })
  }

  // React Flow removes nothing itself. The scope of a system context cannot go: the others
  // do, and the refusal shows.
  // On a selected line for one relationship it asks, then deletes the relationship from the
  // model. React Flow adds the lines of deleted cards: those only go with their cards.
  const onBeforeDelete: OnBeforeDelete<CanvasNode, LineEdge> = async ({
    nodes: chosen,
    edges: chosenLines,
  }) => {
    const ids = chosen.filter((n) => n.type === "card").map((n) => n.id)
    if (ids.length > 0) {
      removeCards(ids)
    } else if (chosenLines.length === 1 && chosenLines[0].data?.single) {
      askToDelete(chosenLines[0].data.single)
    }
    return false
  }

  // While a confirmation is open, asking again does nothing: the delete in flight stays.
  const askToDelete = (relationship: Relationship) => {
    if (deleting) return
    relationships.remove.reset()
    setDeleting(relationship)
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
          // Only the scope of a system context is refused this way; without it, try again.
          const others = ids.filter((id) => id !== view.scope)
          const scopeRefused =
            view.kind === "system_context" &&
            others.length < ids.length &&
            isApiError(error) &&
            error.status === 400 &&
            error.code === "validation_failed"
          if (!scopeRefused) {
            refused(error)
            return
          }
          const scope = model.elements.find((e) => e.id === view.scope)
          setRefusal(
            `${scope?.name ?? "Its scope"} is what this view is about and stays on it.`
          )
          if (others.length === 0) return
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
    // While "Connect" waits, a click on a card is its target and selects nothing.
    if (lines.from) {
      if (node.type === "card") lines.pick(node.id)
      return
    }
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

  // A right-click on a card selects it and opens its menu where the pointer is.
  const onNodeContextMenu: NodeMouseHandler<CanvasNode> = (event, node) => {
    if (node.type !== "card") return
    event.preventDefault()
    lines.cancel()
    select({ type: "element", id: node.id })
    setMenu({
      type: "card",
      x: event.clientX,
      y: event.clientY,
      element: node.data.element,
    })
  }

  const onEdgeContextMenu: EdgeMouseHandler<LineEdge> = (event, edge) => {
    if (edge.data) openLineMenu(event, edge.data)
  }

  const copyReference = (at: MenuAt) =>
    copyText(
      navigator.clipboard,
      at.type === "card"
        ? referenceOfCard(at.element, workspace)
        : referenceOfRelationship(model, at.relationship, workspace)
    ).catch(refused)

  const connectingFrom = lines.from
    ? model.elements.find((e) => e.id === lines.from)
    : undefined

  return (
    <div className="flex h-full w-full flex-col">
      <ViewHeader view={view} model={model} workspaceName={workspaceName}>
        <IconAction
          label="View settings"
          aria-pressed={settings}
          onClick={() => {
            select({ type: "nothing" })
            setSettings((open) => !open)
          }}
        >
          <SettingsIcon />
        </IconAction>
        <IconAction
          label={shell.focus ? "Leave focus" : "Focus on the diagram"}
          aria-pressed={shell.focus}
          onClick={() => shell.setFocus(!shell.focus)}
        >
          {shell.focus ? <MinimizeIcon /> : <MaximizeIcon />}
        </IconAction>
      </ViewHeader>
      <CanvasToolbar
        onView={graph.nodes.map((n) => n.data.paletteRow)}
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
          return mutations.arrange.mutateAsync(view.id).then((answer) => {
            drag.release()
            fitAfter.current = answer
            setFitAsked((n) => n + 1)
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
        <div className="border-b p-2">
          <Alert variant="destructive">
            <AlertDescription>{refusal}</AlertDescription>
            <AlertAction>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Dismiss"
                onClick={() => setRefusal(null)}
              >
                <XIcon />
              </Button>
            </AlertAction>
          </Alert>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1">
        <div
          className="relative min-h-0 min-w-0 flex-1 outline-none"
          role="application"
          aria-label="Diagram"
          // Focusable, so that a click on the pane moves the focus here from elsewhere.
          tabIndex={-1}
          onKeyDown={onCanvasKeyDown}
        >
          {connectingFrom ? (
            <div
              role="status"
              className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded border bg-card px-2.5 py-1 text-xs text-card-foreground shadow-sm"
            >
              Connect: {connectingFrom.name}. Click the target.
            </div>
          ) : null}
          <ZoomContext value={zoom}>
            <ReactFlow<CanvasNode, LineEdge>
              className={lines.connecting ? "connecting" : undefined}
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
              deleteKeyCode={null}
              // Arrow keys would move cards without a drop to save them.
              disableKeyboardA11y
              connectionMode={ConnectionMode.Loose}
              isValidConnection={lines.isValidConnection}
              onConnect={lines.onConnect}
              onConnectStart={lines.onConnectStart}
              onConnectEnd={lines.onConnectEnd}
              onReconnect={lines.onReconnect}
              onReconnectStart={lines.onReconnectStart}
              onReconnectEnd={lines.onReconnectEnd}
              reconnectRadius={14}
              zIndexMode="manual"
              onNodeClick={onNodeClick}
              onEdgeClick={(_, edge) => {
                if (!lines.from) edge.data?.onPick()
              }}
              onNodeContextMenu={onNodeContextMenu}
              onEdgeContextMenu={onEdgeContextMenu}
              onPaneClick={() => {
                lines.cancel()
                select({ type: "nothing" })
              }}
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
              <ZoomControls fit={FIT} />
              <MiniMap<CanvasNode>
                pannable
                zoomable
                position="bottom-right"
                style={MINIMAP}
                nodeColor={minimapColor}
                nodeStrokeColor={minimapBorder}
                nodeClassName={minimapTint}
              />
            </ReactFlow>
          </ZoomContext>
        </div>
        {on.type !== "nothing" ? (
          <SidePanel
            title="Details"
            onClose={() => select({ type: "nothing" })}
          >
            <ViewDetails
              workspace={workspace}
              view={view}
              model={model}
              on={on}
              select={select}
            />
          </SidePanel>
        ) : settings ? (
          <SidePanel title="View settings" onClose={() => setSettings(false)}>
            <ViewForm
              key={view.id}
              workspace={workspace}
              model={model}
              view={view}
              onCreated={() => {}}
              onDeleted={onDeleted}
              onCancel={() => setSettings(false)}
            />
          </SidePanel>
        ) : null}
      </div>
      {menu ? (
        <CardMenu
          key={`${menu.x},${menu.y}`}
          menu={menu}
          removable={
            menu.type === "card" && removableFromView(view, menu.element.id)
          }
          zoom={zoomOf(zoom, menu)}
          onZoom={(element, view) => zoom?.go(element, view)}
          onOpenInModel={(element) =>
            navigate(`${modulePath(workspace, "model")}?element=${element.id}`)
          }
          onConnect={(element) => lines.start(element.id)}
          onCopy={(at) => void copyReference(at)}
          onRemove={(element) => removeCards([element.id])}
          onDelete={askToDelete}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {deleting ? (
        <ConfirmDelete
          open
          title="Delete this relationship?"
          pending={relationships.remove.isPending}
          error={relationships.remove.error?.message}
          onConfirm={() =>
            relationships.remove.mutate(deleting, {
              onSuccess: () => {
                setDeleting(null)
                if (on.type === "relationship" && on.id === deleting.id) {
                  select({ type: "nothing" })
                }
              },
            })
          }
          onClose={() => setDeleting(null)}
        >
          {labelOf(model, deleting.source)} → {labelOf(model, deleting.target)}.
          The elements stay. This cannot be undone.
        </ConfirmDelete>
      ) : null}
    </div>
  )
}

/** The zoom action of the card a menu is open on, once the views are known. */
function zoomOf(
  zoom: ReturnType<typeof useZoomIn>,
  menu: MenuAt
): { label: string; deeper: View[] } | null {
  if (!zoom || menu.type !== "card") return null
  const label = zoomLabel(menu.element.kind)
  return label ? { label, deeper: deeperViews(zoom.views, menu.element) } : null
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

/** Cards in the minimap are filled in their colours; a frame, as on the canvas, is not. */
function minimapColor(node: CanvasNode): string {
  if (node.type === "frame") return "transparent"
  if (!node.data.paletteRow) return "var(--muted-foreground)"
  return PALETTE[node.data.paletteRow].fill
}

/** A card in a group's colour has it in the minimap too. */
function minimapTint(node: CanvasNode): string {
  return (node.type === "card" && node.data.tint) || ""
}

/** In the minimap a card has its palette border and a frame the boundary colour. */
function minimapBorder(node: CanvasNode): string {
  if (node.type === "frame") return "var(--c4-boundary)"
  if (!node.data.paletteRow) return "transparent"
  return PALETTE[node.data.paletteRow].border
}
