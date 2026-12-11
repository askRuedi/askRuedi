import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { referenceOfView, ViewList } from "./ViewList"
import { shop, view } from "./testViews"

const { store, orders } = shop()
const landscape = view("system_landscape", "Acme landscape")
const context = view("system_context", "Online Store in context", store)
const containers = view("container", "Online Store: containers", store)
const components = view("component", "Order Service: components", orders)
const views = [landscape, context, containers, components]

const nothing = () => {}

function render(props: Partial<Parameters<typeof ViewList>[0]> = {}) {
  return renderToString(
    <MemoryRouter>
      <ViewList
        views={views}
        selectedId={null}
        filter=""
        onFilter={nothing}
        onDelete={nothing}
        onCopy={() => Promise.resolve()}
        onNew={nothing}
        onCollapse={nothing}
        {...props}
      />
    </MemoryRouter>
  )
}

describe("the list of views", () => {
  it("has a section per kind, each listing its views by name", () => {
    const html = render()
    const headings = [...html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(
      (m) => m[1]
    )
    expect(headings).toEqual([
      "System landscape",
      "System context",
      "Container diagram",
      "Component diagram",
    ])
    for (const v of views) {
      expect(html).toContain(`href="/?view=${v.id}"`)
      expect(html).toContain(v.name)
    }
    expect(html.indexOf("Acme landscape")).toBeLessThan(
      html.indexOf("Online Store in context")
    )
    expect(html.indexOf("Online Store: containers")).toBeLessThan(
      html.indexOf("Order Service: components")
    )
  })

  it("marks the open view", () => {
    const html = render({ selectedId: containers.id })
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
    expect(html).toMatch(
      new RegExp(
        `aria-current="true"[^>]*href="/\\?view=${containers.id}"|href="/\\?view=${containers.id}"[^>]*aria-current="true"`
      )
    )
  })

  it("keeps only the views whose name matches the filter", () => {
    const html = render({ filter: "context" })
    expect(html).toContain("Online Store in context")
    expect(html).not.toContain("Acme landscape")
    expect(html).not.toContain("Order Service: components")
    expect(html).toContain("No match")
  })

  it("says so when there are no views", () => {
    expect(render({ views: [] })).toContain("None yet")
  })

  it("leads to the library, and marks it while no view is open", () => {
    expect(render()).toMatch(/aria-current="page"[^>]*>.*All views/s)
    expect(render({ selectedId: containers.id })).not.toContain(
      'aria-current="page"'
    )
  })

  it("offers to fold the list away, to create a view, to copy a reference and to delete on each row", () => {
    const html = render()
    expect(html).toContain('aria-label="Hide the list of views"')
    expect(html).toContain('aria-label="New view"')
    expect(html).toContain('aria-label="Copy a reference to Acme landscape"')
    expect(html).toContain('aria-label="Delete Acme landscape"')
  })

  it("shows what the filter box is for", () => {
    expect(render()).toContain('aria-label="Filter views"')
  })
})

describe("the reference to a view", () => {
  it("names it, its id and its workspace", () => {
    expect(referenceOfView(containers, "acme")).toBe(
      `view "Online Store: containers" id=${containers.id} workspace=acme`
    )
  })
})
