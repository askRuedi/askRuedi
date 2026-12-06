import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { Relationships } from "./Relationships"
import { bookshop, deployedBookshop } from "./testModel"

const { model, web, support, buys, stores } = bookshop()

const render = (element: typeof web) =>
  renderToString(
    <MemoryRouter>
      <Relationships model={model} element={element} />
    </MemoryRouter>
  )

describe("an element's relationships", () => {
  it("lists outgoing and incoming relationships with the other end's name", () => {
    const html = render(web)
    expect(html).toContain("Outgoing")
    expect(html).toContain("Incoming")
    // Outgoing: Web App -> Orders DB. The other end is named with its path.
    expect(html).toContain("Online Store / Orders DB")
    expect(html).toContain("Reads and writes")
    expect(html).toContain(`href="/?relationship=${stores.id}"`)
    // Incoming: Shopper -> Web App.
    expect(html).toContain("Shopper")
    expect(html).toContain("Buys books")
    expect(html).toContain("HTTPS")
    expect(html).toContain(`href="/?relationship=${buys.id}"`)
    // Basket's relationship is not Web App's own.
    expect(html).not.toContain("Charges cards")
  })

  it("offers to add one starting from this element", () => {
    expect(render(web)).toContain(
      `href="/?new=relationship&amp;source=${web.id}"`
    )
  })

  it("names a deployment element with its environment and nodes", () => {
    const deployed = deployedBookshop()
    const html = renderToString(
      <MemoryRouter>
        <Relationships model={deployed.model} element={deployed.balancer} />
      </MemoryRouter>
    )
    expect(html).toContain("Live / AWS / EKS / Web App")
    expect(html).toContain("Forwards requests to")
  })

  it("says so when there are none", () => {
    expect(render(support)).toContain("No relationships yet")
  })
})
