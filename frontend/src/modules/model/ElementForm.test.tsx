// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { Element, Model } from "@/api/types"
import { optionsOf } from "@/test/dom"
import { PALETTE } from "./c4Colour"
import { ElementForm } from "./ElementForm"
import { kindInfo } from "./kinds"
import { bookshop, deployedBookshop, group } from "./testModel"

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
  const { model, shopper, support, store, web, payments } = bookshop()
  /** What comes before the first field: the heading with its icon. */
  const head = (html: string) => html.slice(0, html.indexOf("<label"))

  it("sits on a tile in the element's colours", () => {
    expect(head(render(model, support))).toContain(PALETTE.person.className)
    expect(head(render(model, shopper))).toContain(
      PALETTE.externalPerson.className
    )
    expect(head(render(model, store))).toContain(
      PALETTE.softwareSystem.className
    )
    expect(head(render(model, web))).toContain(PALETTE.container.className)
    expect(head(render(model, payments))).toContain(
      PALETTE.externalSoftwareSystem.className
    )
  })

  it("sits on a tile in the colours a new element will have", () => {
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
    expect(start("person", undefined)).toContain(PALETTE.person.className)
    expect(start("person", { external: true })).toContain(
      PALETTE.externalPerson.className
    )
    expect(start("software_system", undefined)).toContain(
      PALETTE.softwareSystem.className
    )
    expect(start("software_system", { external: true })).toContain(
      PALETTE.externalSoftwareSystem.className
    )
    expect(start("container", { parent: payments.id })).toContain(
      PALETTE.externalContainer.className
    )
    expect(start("container", { parent: store.id })).toContain(
      PALETTE.container.className
    )
  })
})

describe("the environment of a new deployment element", () => {
  const { model, live, staging, aws } = deployedBookshop()
  const form = (
    kind: string,
    defaults?: { environment?: string; parent?: string }
  ) => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ElementForm
          workspace="acme"
          model={model}
          info={kindInfo(kind)!}
          defaults={defaults}
          onCreated={nothing}
          onDeleted={nothing}
          onCancel={nothing}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const fresh = (...args: Parameters<typeof form>) =>
    renderToString(form(...args))

  it("is chosen in the form when the element was started without one", async () => {
    const html = fresh("deployment_node")
    expect(labels(html)).toContain("Environment")
    const environments = await optionsOf(
      form("deployment_node"),
      /^Environment/
    )
    expect(environments).toContain(live.name)
    expect(environments).toContain(staging.name)
    expect(labels(html).indexOf("Environment")).toBeLessThan(
      labels(html).indexOf("Parent")
    )
    // Until it is chosen there is no node to sit inside, and nothing to save.
    expect(html).not.toContain(`${live.name} / ${aws.name}`)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Save</)
  })

  it("is not asked for when the start or the parent already says it", () => {
    expect(
      labels(fresh("deployment_node", { environment: live.id }))
    ).not.toContain("Environment")
    expect(
      labels(fresh("infrastructure_node", { parent: aws.id }))
    ).not.toContain("Environment")
    expect(labels(render(model, aws))).not.toContain("Environment")
  })

  it("is no field of an element outside a deployment", () => {
    expect(labels(fresh("container"))).not.toContain("Environment")
  })
})
