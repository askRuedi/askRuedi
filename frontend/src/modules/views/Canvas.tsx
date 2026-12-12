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
import {
  CheckIcon,
  ChevronRightIcon,
  EyeIcon,
  InfoIcon,
  MaximizeIcon,
  MinimizeIcon,
  PencilIcon,
  SettingsIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useIsMutating } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"

import { isApiError } from "@/api/client"
import type {
  CatchUp,
  Element,
  LineLayout,
  Model,
  Relationship,
  Routing,
  View,
  ViewDetail,
} from "@/api/types"
import { ConfirmDelete } from "@/app/ConfirmDelete"
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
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
import { AddPanel } from "./AddPanel"
import { CanvasToolbar, type Tool } from "./CanvasToolbar"
import { CompactNotice } from "./CompactNotice"
import { addableElements, samePlaces } from "./choices"
import { CardNode } from "./ElementCard"
import { FRAME_HEADER_ATTRIBUTE, FrameNode } from "./FrameNode"
import {
  buildGraph,
  type CanvasNode,
  LINE_LAYER,
  type LineEdgeData,
  linesToRoute,
} from "./graph"
import { lineLayoutOf, useHistory } from "./history"
import { RoutingMenu, RoutingSection } from "./Routing"
import { drawLines } from "./routes"
import { formKey, Inspector } from "./Inspector"
import { Legend } from "./Legend"
import { SelectionBar } from "./SelectionBar"
import { useViewMutations } from "./queries"
import { type LineData, RelationshipLine } from "./RelationshipLine"
import { deeperViews, zoomLabel } from "./zoom"
import { ZoomContext, useZoomIn } from "./ZoomIn"
import { useCardDrag } from "./useCardDrag"
import { useConnect } from "./useConnect"
import type { OnView } from "./useViews"
import { removableFromView } from "./removable"
import { svgOf } from "./svg"
import { type ExportFormat, ImportDialog, TransferMenu } from "./Transfer"
import { download, fileNameOf, pngOf, viewFile } from "./viewFile"
import { ViewSettings } from "./ViewSettings"
import { IconAction, ViewHeader } from "./ViewHeader"
import { ElementInView } from "./ElementInView"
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
 * A fit keeps free the strip the minimap lies on (bottom right), the row of the zoom
 * buttons (bottom left) and the row of the legend and the notice (top), so no card is
 * under any of them once a view is fitted.
 */
const FIT = {
  padding: {
    // The legend and the notice lie along the top.
    top: PANEL_MARGIN + CONTROLS_HEIGHT + ROOM / 2,
    bottom: PANEL_MARGIN + CONTROLS_HEIGHT + ROOM / 2,
    left: ROOM,
    right: PANEL_MARGIN + MINIMAP.width + ROOM / 2,
  },
  maxZoom: 1,
}

type LineEdge = Edge<LineData, "line">

/** The keys that take the selected cards off the view, or delete the selected relationship. */
const DELETE_KEYS = ["Delete", "Backspace"]
/** A line whose card is not on the canvas yet. */
const NOT_DRAWN = {
  path: "",
  labelX: 0,
  labelY: 0,
  extent: { id: "", x: 0, y: 0, width: 0, height: 0 },
}
/** A line with nothing of its own: the default route between automatic points. */
const AUTOMATIC: LineLayout = {
  sourceSide: null,
  sourceAt: null,
  targetSide: null,
  targetAt: null,
  routing: null,
}
/** What lies over the page while it is open: the view's shortcuts then belong to it. */
const OVERLAY =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
/** Where a key press is typing, as React Flow tells: fields, and what is marked `nokey`. */
const TYPING = "input, textarea, select, [contenteditable], .nokey"

/** A view is opened to be read; changing it is a mode entered on purpose and left with Done. */
type Mode = "view" | "edit"

/**
 * An open view: its head, its toolbar and its canvas, drawn on React Flow (its cards, the
 * frames around them and its lines), with a panel on the right while one is asked for. It
 * opens in View mode, where nothing can be changed: cards do not move, lines cannot be
 * drawn or reattached, and the menus only lead elsewhere. Edit mode is entered and left
 * with the buttons of the head; every change of the layout made in it is stored at once and
 * is a step that undo takes back. Dragging and the canvas's own selection of several cards
 * live in `useCardDrag`; drawing and reattaching lines in `useConnect`. What is selected
 * comes from the address and goes back to it through `select`.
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
  const [mode, setMode] = useState<Mode>("view")
  const editing = mode === "edit"
  const [tool, setTool] = useState<Tool>("select")
  const [settings, setSettings] = useState(false)
  // The panel beside the canvas: none until one is asked for.
  const [panel, setPanel] = useState<"details" | "add" | null>(null)
  const [legend, setLegend] = useState(true)
  // The selection whose form of the model is open in the details panel, if one is.
  const [modelForm, setModelForm] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  // What an export or an import just did, said for a moment at the foot of the canvas.
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [notice])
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
  const history = useHistory(workspace, view.id, refused)
  /** For a call that changes the layout: its answer is a step that can be undone. */
  const step = (label: string) => ({
    onSuccess: (after: ViewDetail) => history.record(label, view, after),
    onError: refused,
  })

  const drag = useCardDrag({
    workspace,
    view,
    model,
    graph,
    focus,
    focusKey: `${on.type}:${focus ?? ""}`,
    onRefused: refused,
    onMoved: (before, after) => history.record("Move", before, after),
  })

  const lines = useConnect({
    workspace,
    view,
    model,
    select,
    onRefused: refused,
    onStart: () => setRefusal(null),
    onChanged: history.record,
    // A line just drawn opens Model's form for it, ready for its description.
    onDrawn: (relationship) => {
      setPanel("details")
      setModelForm(formKey({ type: "relationship", id: relationship }))
    },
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

  // Where every line runs, jumps and is labelled, with the cards where they lie now.
  const drawn = useMemo(() => {
    const boxes = new Map(
      drag.nodes.flatMap((node) =>
        node.type === "card"
          ? [
              [
                node.id,
                {
                  id: node.id,
                  ...node.position,
                  width: node.data.width,
                  height: node.data.height,
                },
              ] as const,
            ]
          : []
      )
    )
    return drawLines(linesToRoute(graph.edges, boxes), [...boxes.values()])
  }, [drag.nodes, graph.edges])

  const edges = useMemo<LineEdge[]>(
    () =>
      graph.edges.map((edge) => {
        const data = edge.data!
        const selected = lineKeys(data).includes(pickedLine ?? "")
        return {
          ...edge,
          type: "line",
          selected,
          // An end can only be dragged to another point while editing.
          reconnectable: editing && edge.reconnectable,
          // The selected line lies above the others, so its grips can be taken where lines meet.
          zIndex: selected ? LINE_LAYER + 1 : LINE_LAYER,
          data: {
            ...data,
            ...(drawn.get(edge.id) ?? NOT_DRAWN),
            touching:
              focus !== null &&
              (edge.source === focus || edge.target === focus),
            onPick: () => select(lineSelection(data)),
            onMenu: (event: MouseEvent) => openLineMenu(event, data),
          },
        }
      }),
    [graph, drawn, pickedLine, focus, select, openLineMenu, editing]
  )

  // Whoever saw the whole view before the canvas changed its size (a panel opened, the list
  // folded, focus) sees the whole view after it; whoever had zoomed in stays where they were.
  const canvas = useRef<HTMLDivElement>(null)
  const sawAll = useRef(true)
  const noteViewport = () => {
    const el = canvas.current
    if (!flow || !el) return
    const { x, y, zoom } = flow.getViewport()
    const all = flow.getNodesBounds(flow.getNodes())
    sawAll.current =
      all.x >= -x / zoom - 1 &&
      all.y >= -y / zoom - 1 &&
      all.x + all.width <= (el.clientWidth - x) / zoom + 1 &&
      all.y + all.height <= (el.clientHeight - y) / zoom + 1
  }
  // A canvas without a size (hidden, or not laid out yet) has nothing to fit the view to:
  // a fit then would leave a viewport that is not a number.
  const fit = useCallback(
    (options: { duration?: number } = {}) => {
      const el = canvas.current
      if (!flow || !el || el.clientWidth === 0 || el.clientHeight === 0) return
      void flow.fitView({ ...FIT, ...options })
    },
    [flow]
  )
  const sized = `${panel !== null}:${shell.list}:${shell.focus}`
  const seenSize = useRef(sized)
  useEffect(() => {
    if (seenSize.current === sized) return
    seenSize.current = sized
    if (!sawAll.current) return
    // Once React Flow has measured its new size.
    const timer = setTimeout(() => fit({ duration: 200 }), 80)
    return () => clearTimeout(timer)
  }, [sized, fit])

  // After Arrange, the view is fitted once, as soon as the answer's places are drawn.
  useEffect(() => {
    const answer = fitAfter.current
    if (!answer || !flow || !samePlaces(view, answer)) return
    fitAfter.current = null
    fit()
  }, [view, flow, fitAsked, fit])

  // Delete or Backspace, pressed on the canvas itself (a card, a line, the pane), takes the
  // selected cards off the view; anywhere else on the page (the list, the details pane, a
  // popover or a dialog) it does nothing here. React Flow's own key handler, which listens
  // on the whole document, is off.
  const onCanvasKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (!flow || !editing || !DELETE_KEYS.includes(event.key)) return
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
    const taken = (after: ViewDetail) =>
      history.record("Remove from view", view, after)
    mutations.removeElements.mutate(
      { id: view.id, ids },
      {
        onSuccess: (after) => {
          taken(after)
          removed(ids)
        },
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
            {
              onSuccess: (after) => {
                taken(after)
                removed(others)
              },
              onError: refused,
            }
          )
        },
      }
    )
  }

  const addable = useMemo(() => addableElements(view, model), [view, model])

  const cardElements = useMemo(
    () => graph.nodes.map((n) => n.data.element),
    [graph]
  )

  // Found by name: the card is selected and brought to the middle, near enough to read.
  const find = (id: string) => {
    const node = graph.nodes.find((n) => n.id === id)
    select({ type: "element", id })
    if (!flow || !node) return
    void flow.setCenter(
      node.position.x + node.data.width / 2,
      node.position.y + node.data.height / 2,
      { zoom: Math.max(flow.getZoom(), 0.8), duration: 300 }
    )
  }

  const arrange = () => {
    setRefusal(null)
    mutations.arrange.mutate(view.id, {
      onSuccess: (answer) => {
        history.record("Arrange", view, answer)
        drag.release()
        fitAfter.current = answer
        setFitAsked((n) => n + 1)
      },
      onError: refused,
    })
  }

  const catchUp = (body: CatchUp) => {
    setRefusal(null)
    mutations.catchUp.mutate(
      { id: view.id, body },
      step(body.add === "accept" ? "Add elements" : "Remove from view")
    )
  }

  // An export is made of the view as it is stored and handed to the browser: nothing changes.
  const exportAs = async (format: ExportFormat) => {
    setRefusal(null)
    const name = fileNameOf(view, format)
    try {
      if (format === "json") {
        const text = JSON.stringify(viewFile(view, model), null, 2)
        download(name, new Blob([text], { type: "application/json" }))
      } else {
        const svg = svgOf(view, model)
        download(
          name,
          format === "svg"
            ? new Blob([svg], { type: "image/svg+xml" })
            : await pngOf(svg)
        )
      }
      setNotice(`Exported ${name}`)
    } catch (error) {
      setRefusal(
        `The ${format.toUpperCase()} export failed. ${error instanceof Error ? error.message : ""}`
      )
    }
  }

  // Leaving Edit: every change is stored already, so nothing is lost; the steps are forgotten.
  const done = () => {
    lines.cancel()
    history.clear()
    setMode("view")
    setPanel((open) => (open === "add" ? null : open))
  }

  // A change is on its way to the server: the status says so, and Done waits for it.
  const busy = useIsMutating() > 0 || drag.saving

  // The shortcuts of the view: undo and redo while editing, Escape to let go of the
  // selection. Not while typing, and not under a dialog, a menu or a popover.
  const keys = useRef({ editing, history, select, cancel: lines.cancel })
  useEffect(() => {
    keys.current = { editing, history, select, cancel: lines.cancel }
  })
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest?.(TYPING)) return
      if (document.querySelector(OVERLAY)) return
      const now = keys.current
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (now.editing && mod && key === "z") {
        event.preventDefault()
        if (event.shiftKey) now.history.redo()
        else now.history.undo()
      } else if (now.editing && mod && key === "y") {
        event.preventDefault()
        now.history.redo()
      } else if (event.key === "Escape") {
        now.cancel()
        now.select({ type: "nothing" })
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  // A change still on its way would be lost with the page: the browser asks first.
  useEffect(() => {
    if (!busy) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", ask)
    return () => window.removeEventListener("beforeunload", ask)
  }, [busy])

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

  const selected =
    on.type === "element" ? model.elements.find((e) => e.id === on.id) : null
  const selectedRelationship =
    on.type === "relationship"
      ? model.relationships.find((r) => r.id === on.id)
      : null
  const selectedLine =
    on.type === "line" ? view.lines.find((l) => l.id === on.id) : null
  const clearSelection = () => select({ type: "nothing" })
  const showDetails = (
    <Button variant="outline" size="sm" onClick={() => setPanel("details")}>
      <InfoIcon data-icon="inline-start" />
      Details
    </Button>
  )
  // The line of the selected relationship, when it has one of its own on this view.
  const ownLine = selectedRelationship
    ? view.lines.find(
        (l) =>
          l.relationships.length === 1 &&
          l.relationships[0] === selectedRelationship.id
      )
    : undefined
  const route = (label: string, layout: LineLayout) => {
    if (!selectedRelationship) return
    setRefusal(null)
    mutations.attach.mutate(
      { id: view.id, relationship: selectedRelationship.id, ...layout },
      step(label)
    )
  }
  const routing = ownLine
    ? {
        layout: lineLayoutOf(ownLine),
        onRouting: (value: Routing | null) =>
          route("Change routing", { ...lineLayoutOf(ownLine), routing: value }),
        onReset: () => route("Reset routing", AUTOMATIC),
      }
    : null
  const selectionBar = selected ? (
    <SelectionBar name={selected.name} onClear={clearSelection}>
      <DrillDown zoom={zoom} element={selected} />
      {showDetails}
      {editing && removableFromView(view, selected.id) ? (
        <IconAction
          label="Remove from view"
          onClick={() => removeCards([selected.id])}
        >
          <Trash2Icon />
        </IconAction>
      ) : null}
    </SelectionBar>
  ) : selectedRelationship ? (
    <SelectionBar
      name={
        selectedRelationship.description?.trim() ||
        `${labelOf(model, selectedRelationship.source)} → ${labelOf(model, selectedRelationship.target)}`
      }
      onClear={clearSelection}
    >
      {showDetails}
      {editing && routing ? <RoutingMenu {...routing} /> : null}
    </SelectionBar>
  ) : selectedLine ? (
    <SelectionBar
      name={`${selectedLine.relationships.length} relationships`}
      onClear={clearSelection}
    >
      {showDetails}
    </SelectionBar>
  ) : null

  const connectingFrom = lines.from
    ? model.elements.find((e) => e.id === lines.from)
    : undefined

  return (
    <div className="flex h-full w-full flex-col">
      <ViewHeader view={view} model={model} workspaceName={workspaceName}>
        {editing ? (
          <span
            role="status"
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full",
                refusal
                  ? "bg-destructive"
                  : busy
                    ? "bg-amber-500"
                    : "bg-emerald-600"
              )}
            />
            {refusal
              ? "Last change not saved"
              : busy
                ? "Saving…"
                : history.changes === 0
                  ? "Saved"
                  : `Saved · ${history.changes} ${history.changes === 1 ? "change" : "changes"}`}
          </span>
        ) : null}
        <div
          role="group"
          aria-label="Mode"
          className="flex items-center rounded-lg border bg-muted p-0.5"
        >
          {(
            [
              ["view", "View", EyeIcon],
              ["edit", "Edit", PencilIcon],
            ] as const
          ).map(([value, label, Icon]) => (
            <Button
              key={value}
              size="sm"
              variant="ghost"
              aria-pressed={mode === value}
              disabled={value === "view" && busy}
              className={cn(
                "h-7 gap-1.5 px-3",
                mode === value
                  ? "bg-background text-foreground shadow-xs hover:bg-background"
                  : "text-muted-foreground"
              )}
              onClick={() => (value === "edit" ? setMode("edit") : done())}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
        {editing ? (
          <Button size="sm" disabled={busy} onClick={done}>
            <CheckIcon data-icon="inline-start" />
            Done
          </Button>
        ) : null}
        <TransferMenu
          onImport={() => {
            mutations.restore.reset()
            setImporting(true)
          }}
          onExport={(format) => void exportAs(format)}
        />
        <IconAction
          label="View settings"
          aria-haspopup="dialog"
          onClick={() => setSettings(true)}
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
        editing={editing}
        onView={cardElements}
        model={model}
        onFind={find}
        history={history}
        adding={panel === "add"}
        onAdd={() => setPanel((open) => (open === "add" ? null : "add"))}
        arranging={mutations.arrange.isPending}
        onArrange={arrange}
        tool={tool}
        onTool={setTool}
        legend={legend}
        onLegend={() => setLegend((shown) => !shown)}
        details={panel === "details"}
        onDetails={() =>
          setPanel((open) => (open === "details" ? null : "details"))
        }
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
          ref={canvas}
          onKeyDown={onCanvasKeyDown}
        >
          {legend ? (
            <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[45%]">
              <Legend rows={graph.nodes.map((n) => n.data.paletteRow)} />
            </div>
          ) : null}
          {editing ? (
            <CompactNotice
              view={view}
              model={model}
              pending={mutations.catchUp.isPending}
              onReviewMissing={() => setPanel("add")}
              onCatchUp={catchUp}
            />
          ) : null}
          {selectionBar}
          {notice ? (
            <div
              role="status"
              className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm text-card-foreground shadow-md"
            >
              <CheckIcon aria-hidden className="size-4 text-emerald-600" />
              {notice}
            </div>
          ) : null}
          {connectingFrom ? (
            <div
              role="status"
              className="pointer-events-none absolute top-28 left-1/2 z-10 -translate-x-1/2 rounded border bg-card px-2.5 py-1 text-xs text-card-foreground shadow-sm"
            >
              Connect: {connectingFrom.name}. Click the target.
            </div>
          ) : null}
          <ZoomContext value={zoom}>
            <ReactFlow<CanvasNode, LineEdge>
              className={cn(
                editing && "editing",
                lines.connecting && "connecting"
              )}
              nodes={drag.nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onInit={setFlow}
              onMoveEnd={noteViewport}
              nodesDraggable={editing && tool === "select"}
              nodesConnectable={editing}
              edgesReconnectable={editing}
              // The select tool draws a box on the canvas; the middle button still moves it.
              panOnDrag={editing && tool === "select" ? [1] : true}
              selectionOnDrag={editing && tool === "select"}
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
        {panel === "add" && editing ? (
          <SidePanel title="Add element" onClose={() => setPanel(null)}>
            <AddPanel
              model={model}
              addable={addable}
              suggested={view.pending.add ?? []}
              onView={cardElements}
              pending={mutations.place.isPending || mutations.catchUp.isPending}
              onAdd={(element) => {
                setRefusal(null)
                mutations.place.mutate(
                  { id: view.id, elements: [{ element }] },
                  step("Add element")
                )
              }}
              onAddSuggested={() => catchUp({ add: "accept" })}
              onDismissSuggested={() => catchUp({ add: "dismiss" })}
            />
          </SidePanel>
        ) : panel === "details" ? (
          <Inspector
            workspace={workspace}
            view={view}
            model={model}
            on={on}
            select={select}
            editing={editing}
            form={modelForm}
            onForm={setModelForm}
            onClose={() => setPanel(null)}
            relationshipActions={() =>
              editing && routing ? (
                <RoutingSection
                  {...routing}
                  pending={mutations.attach.isPending}
                />
              ) : null
            }
            elementActions={(element) => (
              <ElementInView
                view={view}
                model={model}
                element={element}
                editing={editing}
                zoom={zoom}
                select={select}
                onRemove={() => removeCards([element.id])}
              />
            )}
          />
        ) : null}
      </div>
      {importing ? (
        <ImportDialog
          view={view}
          pending={mutations.restore.isPending}
          error={mutations.restore.error?.message}
          onClose={() => setImporting(false)}
          onImport={(plan, fileName) =>
            mutations.restore.mutate(
              { id: view.id, layout: plan.layout },
              {
                onSuccess: (after) => {
                  // While editing, an import is a step like any other.
                  if (editing) history.record("Import", view, after)
                  drag.release()
                  setImporting(false)
                  setNotice(`Imported the layout from ${fileName}`)
                  fitAfter.current = after
                  setFitAsked((n) => n + 1)
                },
              }
            )
          }
        />
      ) : null}
      {settings ? (
        <ViewSettings
          workspace={workspace}
          model={model}
          view={view}
          onClose={() => setSettings(false)}
          onDeleted={onDeleted}
        />
      ) : null}
      {menu ? (
        <CardMenu
          key={`${menu.x},${menu.y}`}
          menu={menu}
          editing={editing}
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
          title="Delete this relationship from the model?"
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
          It goes from the model and from every view. The elements stay. This
          cannot be undone.
        </ConfirmDelete>
      ) : null}
    </div>
  )
}

/**
 * The way one level down from a selected element: "Containers" on a software system,
 * "Components" on a container. It opens the view there is, or the dialog of a new one.
 */
function DrillDown({
  zoom,
  element,
}: {
  zoom: ReturnType<typeof useZoomIn>
  element: Element
}) {
  const label = zoomLabel(element.kind)
  if (!zoom || !label) return null
  const deeper = deeperViews(zoom.views, element)
  return (
    <Button
      variant="outline"
      size="sm"
      title={
        deeper.length > 0
          ? `Open ${deeper[0].name}`
          : `Create a view of the ${label.toLowerCase()} of ${element.name}`
      }
      onClick={() => zoom.go(element, deeper[0])}
    >
      <ChevronRightIcon data-icon="inline-start" />
      {label}
    </Button>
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
