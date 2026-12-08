import {
  BaseEdge,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  getSmoothStepPath,
} from "@xyflow/react"
import { memo, type MouseEvent, useId } from "react"

import { cn } from "@/lib/utils"
import { LINE_OFFSET, type LineEdgeData } from "./graph"

/** A line as the canvas draws it: the graph's data and what the canvas adds about focus. */
export type LineData = LineEdgeData & {
  /** It touches the selected card, so it is drawn stronger. */
  touching: boolean
  /** Selects what the line stands for; its label is clickable too. */
  onPick: () => void
  /** Opens the line's menu where the pointer is; its label can be right-clicked too. */
  onMenu: (event: MouseEvent) => void
}

/**
 * A line for one or more relationships: a smooth-step path with a closed arrowhead and its
 * label in a small box at the middle. A derived line is thinner. The label lies above cards
 * and frames, on a solid background, at most as wide as the room the server keeps for it
 * (`Arranger.LABEL_WIDTH`, 170 pixels) and two lines high; longer text ends in an ellipsis
 * and shows in full as its title.
 */
function RelationshipLineComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps<Edge<LineData, "line">>) {
  const marker = `arrow-${useId().replace(/:/g, "")}`
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 8,
    offset: LINE_OFFSET,
  })
  const strong = selected || data?.touching
  const color = strong ? "var(--foreground)" : "var(--edge)"
  const base = data?.line.derived ? 1 : 1.5
  const width = selected ? base + 1.5 : strong ? base + 1 : base

  return (
    <>
      <defs>
        <marker
          id={marker}
          viewBox="0 0 12 12"
          refX="11"
          refY="6"
          markerWidth="14"
          markerHeight="14"
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path
            d="M1,1 L11,6 L1,11 Z"
            style={{ fill: color, stroke: color }}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </marker>
      </defs>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={`url(#${marker})`}
        style={{ stroke: color, strokeWidth: width }}
      />
      {data?.label ? (
        <EdgeLabelRenderer>
          <div
            title={data.label}
            role="button"
            tabIndex={0}
            onClick={(event) => {
              event.stopPropagation()
              data.onPick()
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return
              event.preventDefault()
              data.onPick()
            }}
            onContextMenu={(event) => {
              event.stopPropagation()
              data.onMenu(event)
            }}
            className={cn(
              "nodrag nopan pointer-events-auto absolute max-w-[170px] cursor-pointer rounded border bg-card px-1.5 py-0.5 text-center text-[10px] leading-[1.3] font-medium shadow-sm",
              "line-clamp-2 [overflow-wrap:anywhere]",
              strong
                ? "border-foreground/60 text-card-foreground"
                : "border-border text-edge",
              selected && "outline-2 outline-offset-1 outline-foreground"
            )}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}

export const RelationshipLine = memo(RelationshipLineComponent)
