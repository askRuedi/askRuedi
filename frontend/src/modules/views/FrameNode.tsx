import type { Node, NodeProps } from "@xyflow/react"
import { memo } from "react"

import type { Element } from "@/api/types"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { c4TypeName } from "../model/c4Colour"
import { kindInfo } from "../model/kinds"

/**
 * What a frame shows: the element whose cards it holds. `focused` when that element is what
 * the address selects; a frame is never selected the way cards are, or it would be dragged
 * along with them.
 */
export type FrameNodeData = { element: Element; focused: boolean }

/** Marks a frame's header: a click there selects the framed element, elsewhere nothing. */
export const FRAME_HEADER_ATTRIBUTE = "data-frame-header"

/**
 * A frame around the cards of an element that is not on the view: C4's boundary, a dashed
 * line in the boundary colour with nothing behind the cards, and a header with the
 * element's name and kind in the same colour.
 */
function FrameNodeComponent({ data }: NodeProps<Node<FrameNodeData, "frame">>) {
  return (
    <div
      className={cn(
        "h-full w-full overflow-hidden rounded-lg border border-dashed border-(--c4-boundary) bg-transparent",
        data.focused && "outline-2 outline-offset-2 outline-foreground"
      )}
    >
      <div
        {...{ [FRAME_HEADER_ATTRIBUTE]: "" }}
        className="flex h-9 cursor-pointer items-center gap-2 px-3 text-xs text-(--c4-boundary)"
      >
        <Tooltip>
          <TooltipTrigger
            delay={600}
            render={<span className="truncate font-semibold" />}
          >
            {data.element.name}
          </TooltipTrigger>
          <TooltipContent>{data.element.name}</TooltipContent>
        </Tooltip>
        <span className="shrink-0">
          [
          {c4TypeName(data.element.kind) ??
            kindInfo(data.element.kind)?.singular}
          ]
        </span>
      </div>
    </div>
  )
}

export const FrameNode = memo(FrameNodeComponent)
