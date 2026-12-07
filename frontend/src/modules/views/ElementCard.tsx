import { Handle, type Node, type NodeProps, Position } from "@xyflow/react"
import { createElement, memo, type ReactNode } from "react"

import { cn } from "@/lib/utils"
import { elementIcon, kindInfo } from "../model/kinds"
import { TONE } from "../model/tone"
import { type CardNodeData, HANDLE } from "./graph"
import { ZoomButton } from "./ZoomIn"

/**
 * A card as C4 draws one: the icon, the name, the technology, the start of the description,
 * the kind in words and whether it is internal or external. All cards have one size.
 * It needs no React Flow around it; `CardNode` puts it on the canvas.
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
  const { element, tone, dashed, width, height } = data
  const t = TONE[tone]
  const Icon = elementIcon(element.kind, element.containerType)
  // A container or component is as internal or external as its software system.
  const external = element.external === true || tone === "external"

  return (
    <div
      style={{ width, height }}
      className={cn(
        "group relative flex overflow-visible rounded-md border text-card-foreground shadow-sm",
        t.tint,
        t.border,
        dashed && "border-dashed",
        selected && "outline-2 outline-offset-2 outline-foreground"
      )}
    >
      <span
        aria-hidden
        className={cn("w-1 shrink-0 rounded-l-[5px]", t.stripe)}
      />
      {children}
      <div className="flex min-w-0 flex-1 flex-col px-3 py-2.5">
        <div className="flex items-start gap-2">
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded bg-current/15",
              t.text
            )}
          >
            {Icon ? createElement(Icon, { className: "size-3.5" }) : null}
          </span>
          <div className="min-w-0 flex-1">
            <div
              title={element.name}
              className="truncate text-[13px] leading-4 font-semibold"
            >
              {element.name}
            </div>
            {element.technology ? (
              <div className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">
                {element.technology}
              </div>
            ) : null}
          </div>
        </div>
        {element.description?.trim() ? (
          <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 [overflow-wrap:anywhere] text-muted-foreground">
            {element.description.trim()}
          </p>
        ) : null}
        <div className="mt-auto flex min-w-0 items-center gap-1.5 pt-1.5">
          <span className="truncate text-[9.5px] font-medium tracking-wider text-muted-foreground uppercase">
            {kindInfo(element.kind)?.singular}
          </span>
          {tone !== "neutral" ? (
            <span
              className={cn(
                "shrink-0 rounded border px-1.5 py-px text-[9px] font-semibold tracking-wider uppercase",
                t.text,
                t.border
              )}
            >
              {external ? "external" : "internal"}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}

const SIDES = [
  [Position.Top, HANDLE.top],
  [Position.Right, HANDLE.right],
  [Position.Bottom, HANDLE.bottom],
  [Position.Left, HANDLE.left],
] as const

/**
 * A card on the canvas, with a connection point on each side: lines attach to them, and a
 * line is drawn by dragging from one to a point on another card. Any point connects to any.
 * A software system or container also offers to zoom in, one level deeper.
 */
function CardNodeComponent({
  data,
  selected,
}: NodeProps<Node<CardNodeData, "card">>) {
  return (
    <ElementCard data={data} selected={selected}>
      {SIDES.map(([position, id]) => (
        <Handle
          key={id}
          id={id}
          type="source"
          position={position}
          aria-label={`Connection point ${position} of ${data.element.name}`}
        />
      ))}
      <ZoomButton element={data.element} />
    </ElementCard>
  )
}

export const CardNode = memo(CardNodeComponent)
