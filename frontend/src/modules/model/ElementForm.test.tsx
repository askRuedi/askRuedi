import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { Element, Model } from "@/api/types"
import { ElementForm } from "./ElementForm"
import { kindInfo } from "./kinds"
import { bookshop, group } from "./testModel"
import { TONE } from "./tone"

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

describe("the icon at the head of the form", () => {
  const { model, shopper, store, web, payments } = bookshop()
  /** What comes before the first field: the heading with its icon. */
  const head = (html: string) => html.slice(0, html.indexOf("<label"))

  it("takes the tone of the element", () => {
    expect(head(render(model, shopper))).toContain(TONE.person.text)
    expect(head(render(model, store))).toContain(TONE.internal.text)
    expect(head(render(model, web))).toContain(TONE.internal.text)
    expect(head(render(model, payments))).toContain(TONE.external.text)
  })

  it("takes the tone a new element will have", () => {
    const start = (
      info: string,
      defaults: Parameters<typeof ElementForm>[0]["defaults"]
    ) =>
      head(
        renderToString(
          <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter>
              <ElementForm
                workspace="acme"
                model={model}
                info={kindInfo(info)!}
                defaults={defaults}
                onCreated={nothing}
                onDeleted={nothing}
                onCancel={nothing}
              />
            </MemoryRouter>
          </QueryClientProvider>
        )
      )
    expect(start("person", undefined)).toContain(TONE.person.text)
    expect(start("software_system", undefined)).toContain(TONE.internal.text)
    expect(start("software_system", { external: true })).toContain(
      TONE.external.text
    )
    expect(start("container", { parent: payments.id })).toContain(
      TONE.external.text
    )
    expect(start("container", { parent: store.id })).toContain(
      TONE.internal.text
    )
  })
})
