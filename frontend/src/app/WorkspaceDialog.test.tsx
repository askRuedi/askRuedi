import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import type { BaseColour } from "@/api/types"
import type { ColourField as Field } from "./colours"
import { CreateWorkspaceDialog } from "./WorkspaceDialog"

/** What the dialog gave the colour field to call when a colour is picked. */
let pick: ((colour: BaseColour | null) => void) | undefined

// Keeps the real field, and what the dialog does with a pick, which a string render cannot click.
vi.mock("./colours", async (original) => {
  const colours = await original<typeof import("./colours")>()
  return {
    ...colours,
    ColourField: (props: Parameters<typeof Field>[0]) => {
      pick = props.onChange
      return colours.ColourField(props)
    },
  }
})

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
  html.match(
    /<input[^>]*checked[^>]*>(?:<span[^>]*>(?:<svg.*?<\/svg>)?<\/span>)<span class="sr-only">([^<]+)</
  )?.[1]

describe("the new workspace dialog", () => {
  it("has blue, the brand's C4 blue, chosen", () => {
    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <CreateWorkspaceDialog onClose={nothing} onCreated={nothing} />
      </QueryClientProvider>
    )
    expect(html).toContain("New workspace")
    expect(chosen(html)).toBe("Blue")
    // A pick, and no pick, which keeps blue; neither may throw.
    pick!("violet")
    pick!(null)
  })
})
