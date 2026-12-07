import type { Node, NodeProps } from "@xyflow/react"
import { memo } from "react"

import type { Element } from "@/api/types"
import { cn } from "@/lib/utils"
import { kindInfo } from "../model/kinds"
import { type Tone, TONE } from "../model/tone"

/**
 * What a frame shows: the element whose cards it holds, in that element's tone. `focused`
 * when that element is what the address selects; a frame is never selected the way cards
 * are, or it would be dragged along with them.
 */
export type FrameNodeData = { element: Element; tone: Tone; focused: boolean }

/** Marks a frame's header: a click there selects the framed element, elsewhere nothing. */
export const FRAME_HEADER_ATTRIBUTE = "data-frame-header"

/**
 * A frame around the cards of an element that is not on the view: a header with its name
 * and kind, and a faint tint of its tone behind the cards.
 */
function FrameNodeComponent({ data }: NodeProps<Node<FrameNodeData, "frame">>) {
  const t = TONE[data.tone]
  return (
    <div
      className={cn(
        "h-full w-full overflow-hidden rounded-lg border",
        t.tint,
        t.border,
        data.focused && "outline-2 outline-offset-2 outline-foreground"
      )}
    >
      <div
        {...{ [FRAME_HEADER_ATTRIBUTE]: "" }}
        className={cn(
          "flex h-9 cursor-pointer items-center gap-2 border-b px-3 text-xs",
          t.border
        )}
      >
        <span
          aria-hidden
          className={cn("size-2 shrink-0 rounded-sm", t.stripe)}
        />
        <span
          className="truncate font-semibold text-foreground"
          title={data.element.name}
        >
          {data.element.name}
        </span>
        <span className={cn("shrink-0 font-medium", t.text)}>
          {kindInfo(data.element.kind)?.singular}
        </span>
      </div>
    </div>
  )
}

export const FrameNode = memo(FrameNodeComponent)
