import { Handle, type Node, type NodeProps, Position } from "@xyflow/react"
import { createElement, type CSSProperties, memo, type ReactNode } from "react"

import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { elementIcon, kindInfo } from "../model/kinds"
import { c4TypeName, PALETTE } from "../model/c4Colour"
import {
  type Anchor,
  ANCHORS,
  CORNER_INSET,
  handleOf,
  isCorner,
} from "./anchors"
import type { CardNodeData } from "./graph"
import { namesOf, SHOWN_ON_CARD, shortList } from "../technology/catalogue"
import { ZoomButton } from "./ZoomIn"

/**
 * A card as C4 draws one: the icon, the name, its first technologies in their order (three,
 * then "+N" for the rest; all of them as the title), the start of the description,
 * and the kind in words, with "external" after it for something external. The card is
 * filled in its palette row's colours; a deployment element keeps the UI's neutral ones.
 * All cards have one size. It needs no React Flow around it; `CardNode` puts it on the canvas.
 */
export function ElementCard({
  data,
  selected,
  children,
}: {
  data: CardNodeData
  selected: boolean
  /** The handles, when the card is on the canvas. */
  children?: ReactNode
}) {
  const { element, paletteRow, tint, width, height } = data
  const Icon = elementIcon(element.kind, element.containerType)
  const external = paletteRow ? PALETTE[paletteRow].external : false
  const technologies = shortList(namesOf(element), SHOWN_ON_CARD)

  return (
    <div
      style={{ width, height }}
      className={cn(
        "group relative flex overflow-visible rounded-md border shadow-sm",
        paletteRow
          ? PALETTE[paletteRow].className
          : "border-border bg-card text-card-foreground",
        tint,
        selected && "outline-2 outline-offset-2 outline-foreground"
      )}
    >
      {children}
      <div className="flex min-w-0 flex-1 flex-col px-3 py-2.5">
        <div className="flex items-start gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center">
            {Icon ? createElement(Icon, { className: "size-3.5" }) : null}
          </span>
          <div className="min-w-0 flex-1">
            <Tooltip>
              <TooltipTrigger
                delay={600}
                render={
                  <div className="truncate text-[13px] leading-4 font-semibold" />
                }
              >
                {element.name}
              </TooltipTrigger>
              <TooltipContent>{element.name}</TooltipContent>
            </Tooltip>
            {technologies.text ? (
              <Tooltip>
                <TooltipTrigger
                  delay={600}
                  render={
                    <div className="mt-0.5 truncate font-mono text-[10.5px] opacity-80" />
                  }
                >
                  {technologies.text}
                </TooltipTrigger>
                <TooltipContent>{technologies.full}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        </div>
        {element.description?.trim() ? (
          <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 [overflow-wrap:anywhere] opacity-85">
            {element.description.trim()}
          </p>
        ) : null}
        <div className="mt-auto flex min-w-0 items-center gap-1 pt-1.5 text-[9.5px] font-medium tracking-wider uppercase opacity-90">
          <span className="truncate">
            {c4TypeName(element.kind) ?? kindInfo(element.kind)?.singular}
          </span>
          {external ? (
            <>
              <span aria-hidden>·</span>
              <span className="shrink-0">external</span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}

const POSITION: Record<Anchor["side"], Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
}

/** Where a point's handle lies on its side: along it, and on the outline at a corner. */
function placeOf(anchor: Anchor): CSSProperties {
  if (anchor.side === "left" || anchor.side === "right") {
    return { top: `${anchor.at}%` }
  }
  if (!isCorner(anchor)) return { left: `${anchor.at}%` }
  const inset = `${CORNER_INSET}px`
  return {
    left: anchor.at === 0 ? inset : `calc(100% - ${inset})`,
    [anchor.side]: inset,
  }
}

/**
 * A card on the canvas, with its sixteen connection points: the corners and the quarter
 * points of each side, as on a rectangle in draw.io. Lines attach to them, and a line is
 * drawn by dragging from one to a point on another card; any point connects to any. They
 * only show while the view is edited. A software system or container also offers to zoom
 * in, one level deeper.
 */
function CardNodeComponent({
  data,
  selected,
}: NodeProps<Node<CardNodeData, "card">>) {
  return (
    <ElementCard data={data} selected={selected}>
      {ANCHORS.map((anchor) => (
        <Handle
          key={handleOf(anchor)}
          id={handleOf(anchor)}
          type="source"
          position={POSITION[anchor.side]}
          style={placeOf(anchor)}
          aria-label={`Connection point ${anchor.side} ${anchor.at}% of ${data.element.name}`}
        />
      ))}
      <ZoomButton element={data.element} />
    </ElementCard>
  )
}

export const CardNode = memo(CardNodeComponent)
