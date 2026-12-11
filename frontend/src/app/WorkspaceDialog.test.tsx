import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { CreateWorkspaceDialog } from "./WorkspaceDialog"

// Radix renders a dialog into a portal, which a string render leaves empty: draw it in place.
vi.mock("@/components/ui/dialog", () => {
  const Plain = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Dialog: Plain,
    DialogContent: Plain,
    DialogDescription: Plain,
    DialogFooter: Plain,
    DialogHeader: Plain,
    DialogTitle: Plain,
  }
})

const nothing = () => {}

/** The checked radio's label, from the picker. */
const chosen = (html: string) =>
  html.match(/<label title="([^"]+)"><input[^>]*checked/)?.[1]

describe("the new workspace dialog", () => {
  it("has blue, the brand's C4 blue, chosen", () => {
    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <CreateWorkspaceDialog onClose={nothing} onCreated={nothing} />
      </QueryClientProvider>
    )
    expect(html).toContain("New workspace")
    expect(chosen(html)).toBe("Blue")
    expect(html).toContain("Blue, the first, is the original C4 blue.")
  })
})
