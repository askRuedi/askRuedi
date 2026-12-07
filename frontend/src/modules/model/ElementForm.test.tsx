import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { Element, Model } from "@/api/types"
import { ElementForm } from "./ElementForm"
import { kindInfo } from "./kinds"
import { bookshop, group } from "./testModel"

const nothing = () => {}

function render(model: Model, element: Element) {
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ElementForm
          workspace="acme"
          model={model}
          info={kindInfo(element.kind)!}
          element={element}
          onCreated={nothing}
          onDeleted={nothing}
          onCancel={nothing}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

/** The labels of the form's fields, in order. */
const labels = (html: string) =>
  [...html.matchAll(/<label[^>]*for="[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1])

describe("the group field", () => {
  const { model, support, store, web } = bookshop()

  it("is on every form of a kind that can be in a group, even before there are groups", () => {
    for (const element of [support, store, web]) {
      expect(labels(render(model, element)), element.name).toContain("Group")
    }
  })

  it("comes after the external flag of a person or software system", () => {
    const bank = group("Big Bank")
    const html = render({ ...model, groups: [bank] }, support)
    const fields = labels(html)
    expect(fields.indexOf("Group")).toBe(fields.length - 1)
    expect(fields.indexOf("Group")).toBeGreaterThan(fields.indexOf("External"))
  })
})
