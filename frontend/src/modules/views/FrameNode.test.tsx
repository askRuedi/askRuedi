import type { Node, NodeProps } from "@xyflow/react"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { element } from "../model/testModel"
import { FrameNode, type FrameNodeData } from "./FrameNode"

describe("a frame", () => {
  it("is C4's boundary: dashed, in the boundary colour, with nothing behind the cards", () => {
    const store = element("software_system", "Online Store")
    const props = {
      data: { element: store, focused: false },
    } as unknown as NodeProps<Node<FrameNodeData, "frame">>
    const html = renderToString(<FrameNode {...props} />)
    const root = html.match(/^<div[^>]*>/)![0]
    expect(root).toContain("border-dashed")
    expect(root).toContain("border-(--c4-boundary)")
    expect(root).toContain("bg-transparent")
    expect(html).toContain("text-(--c4-boundary)")
    expect(html).toContain(">Online Store<")
    // C4's name for the type, as the legend writes it.
    expect(html).toMatch(/>\[(<!-- -->)?Software System(<!-- -->)?\]</)
  })
})
