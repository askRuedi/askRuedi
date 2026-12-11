// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { ApiError } from "@/api/client"
import { problemOf } from "@/app/form"
import { optionsOf } from "@/test/dom"
import { ViewFields, ViewForm, VIEW_FIELDS } from "./ViewForm"
import { containerView } from "./testViews"

const nothing = () => {}
const { model, store, orders, detail } = containerView()

type Props = Partial<Parameters<typeof ViewForm>[0]>

const form = (props: Props) => (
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

const render = (props: Props) => renderToString(form(props))

/** The labels of the form's fields, in order. */
const labels = (html: string) =>
  [...html.matchAll(/<label[^>]*for="[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1])

/** The texts of the options of the form's one select. */
const options = (props: Props) => optionsOf(form(props))

describe("the form for a new view", () => {
  it("offers only software systems as the scope of a container diagram", async () => {
    const props: Props = { defaults: { kind: "container", scope: store.id } }
    expect(labels(render(props))).toEqual(["Scope", "Name", "Description"])
    expect(await options(props)).toEqual([
      "Back Office",
      "Mail Service",
      "Online Store",
      "Payment Provider",
    ])
  })

  it("asks for a scope while none is chosen", () => {
    const html = render({ defaults: { kind: "container" } })
    expect(html).toContain("Choose a software system")
    expect(html).toContain('value=""')
  })

  it("offers the containers, by their full names, for a component diagram", async () => {
    const offered = await options({ defaults: { kind: "component" } })
    expect(offered).toContain("Online Store / Order Service")
    expect(offered).toContain("Back Office / Admin UI")
    expect(offered).not.toContain("Online Store")
    expect(offered).not.toContain("Checkout Controller")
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
