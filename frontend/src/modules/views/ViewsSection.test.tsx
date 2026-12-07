import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { shop, view } from "./testViews"
import { ViewLinks } from "./ViewsSection"
import { viewHref } from "./useViews"

const html = (views: ReturnType<typeof view>[], elementId: string) =>
  renderToString(
    <MemoryRouter>
      <ViewLinks workspace="acme" elementId={elementId} views={views} />
    </MemoryRouter>
  )
// What renderToString writes for an address: `&` is escaped.
const href = (viewId: string, element: string) =>
  viewHref("acme", viewId, { type: "element", id: element }).replace(
    /&/g,
    "&amp;"
  )

describe("the views of an element in Model's inspector", () => {
  const { store, web } = shop()

  it("lists each view it is on or scoped to, opening it with the element selected", () => {
    const containers = view("container", "Online Store: containers", store)
    const landscape = view("system_landscape", "Landscape")
    const out = html([containers, landscape], store.id)
    expect(out).toContain(`href="${href(containers.id, store.id)}"`)
    expect(out).toContain(`href="${href(landscape.id, store.id)}"`)
    expect(out).toContain("element=" + store.id)
    expect(out).toContain(">Online Store: containers<")
    expect(out).toContain(">Landscape<")
  })

  it("says so when it is on no view", () => {
    const out = html([], web.id)
    expect(out).toContain("Not on any view yet.")
    expect(out).not.toContain("<a")
  })
})
