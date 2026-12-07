import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { ApiError } from "@/api/client"
import { problemOf } from "@/app/form"
import { ViewFields, ViewForm, VIEW_FIELDS } from "./ViewForm"
import { containerView } from "./testViews"

const nothing = () => {}
const { model, store, orders, detail } = containerView()

function render(props: Partial<Parameters<typeof ViewForm>[0]>) {
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ViewForm
          workspace="acme"
          model={model}
          onCreated={nothing}
          onDeleted={nothing}
          onCancel={nothing}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

/** The labels of the form's fields, in order. */
const labels = (html: string) =>
  [...html.matchAll(/<label[^>]*for="[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1])

/** The texts of the options of the form's one select. */
const options = (html: string) =>
  [...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((m) => m[1])

describe("the form for a new view", () => {
  it("offers only software systems as the scope of a container diagram", () => {
    const html = render({
      defaults: { kind: "container", scope: store.id },
    })
    expect(labels(html)).toEqual(["Scope", "Name", "Description"])
    expect(options(html)).toEqual([
      "Back Office",
      "Mail Service",
      "Online Store",
      "Payment Provider",
    ])
  })

  it("asks for a scope while none is chosen", () => {
    const html = render({ defaults: { kind: "container" } })
    expect(options(html)[0]).toBe("Choose a software system")
    expect(html).toContain('value=""')
  })

  it("offers the containers, by their full names, for a component diagram", () => {
    const html = render({ defaults: { kind: "component" } })
    expect(options(html)).toContain("Online Store / Order Service")
    expect(options(html)).toContain("Back Office / Admin UI")
    expect(options(html)).not.toContain("Online Store")
    expect(options(html)).not.toContain("Checkout Controller")
  })

  it("starts the name as the default for the chosen scope", () => {
    const html = render({ defaults: { kind: "container", scope: store.id } })
    expect(html).toContain('value="Online Store: containers"')
    const components = render({
      defaults: { kind: "component", scope: orders.id },
    })
    expect(components).toContain('value="Order Service: components"')
  })

  it("has no scope field for a landscape", () => {
    const html = render({ defaults: { kind: "system_landscape" } })
    expect(labels(html)).toEqual(["Name", "Description"])
    expect(html).toContain('value="System landscape"')
  })

  it("is saved with Create view, and can be cancelled", () => {
    const html = render({ defaults: { kind: "system_landscape" } })
    expect(html).toContain("Create view")
    expect(html).toContain("Cancel")
    expect(html).not.toContain("Delete view")
  })
})

describe("the form for an existing view", () => {
  it("shows its kind and scope as text, the scope linking to Model", () => {
    const html = render({ view: detail })
    expect(labels(html)).toEqual(["Name", "Description"])
    expect(html).toContain("Container diagram")
    expect(html).toContain(`href="/w/acme/model?element=${store.id}"`)
    expect(html).toContain(">Online Store</a>")
    expect(html).not.toContain("<select")
    expect(html).toContain('value="Online Store: containers"')
  })

  it("is saved with Save, and deleted with Delete view", () => {
    const html = render({ view: detail })
    expect(html).toContain(">Save<")
    expect(html).toContain("Delete view")
    expect(html).not.toContain("Cancel")
  })
})

describe("a problem with the name", () => {
  it("shows on the name field", () => {
    const error = new ApiError({
      status: 409,
      code: "name_taken",
      detail: "The name is already in use",
      errors: [{ field: "name", message: "is already used by another view" }],
    })
    const html = renderToString(
      <MemoryRouter>
        <ViewFields
          workspace="acme"
          model={model}
          kind="container"
          scope={store.id}
          onScope={nothing}
          name="Online Store: containers"
          onName={nothing}
          description=""
          onDescription={nothing}
          problem={problemOf(error, VIEW_FIELDS)}
        />
      </MemoryRouter>
    )
    expect(html).toContain("Name is already used by another view.")
    expect(html).toMatch(/aria-invalid="true"/)
  })
})
