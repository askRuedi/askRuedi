// @vitest-environment jsdom
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { ModulesContext } from "@/shell/ModulesContext"
import { optionsOf } from "@/test/dom"
import { InventoryWorkspace } from "./Inventory"
import { bookshop, deployedBookshop } from "./testModel"
import type { Inventory, Selection } from "./useModel"

const shop = bookshop()
const { model, web, basket, payments, buys, pays } = shop

function page(
  inventory: Inventory,
  more: { selection?: Selection; model?: typeof model } = {}
) {
  return (
    <ModulesContext value={[]}>
      <MemoryRouter>
        <InventoryWorkspace
          workspace="acme"
          model={more.model ?? model}
          inventory={inventory}
          selection={more.selection ?? { type: "none" }}
        />
      </MemoryRouter>
    </ModulesContext>
  )
}

const render = (...args: Parameters<typeof page>) =>
  renderToString(page(...args))
    .replaceAll("<!-- -->", "")
    .replaceAll("&amp;", "&")

describe("all elements", () => {
  const html = render("elements")

  it("is a page of its own, without the tabs of a scope", () => {
    expect(html).toContain("<h1")
    expect(html).toContain("All elements")
    expect(html).not.toContain('role="tab"')
  })

  it("lists every element with its kind, type, parent and technology", () => {
    for (const element of model.elements) expect(html).toContain(element.name)
    for (const head of ["C4 kind", "Parent", "Technologies", "External"]) {
      expect(html).toContain(head)
    }
    // A container's type stands below its kind, not in place of it.
    expect(html).toMatch(/Container<span[^>]*>Database<\/span>/)
    // A component is found by where it sits, down from the system.
    expect(html).toContain("Online Store / Web App")
    expect(html).toContain(`${model.elements.length} elements`)
  })

  it("holds the deployment too, each element under its environment", () => {
    const deployed = deployedBookshop()
    const page = render("elements", { model: deployed.model })
    expect(page).toContain(deployed.balancer.name)
    expect(page).toContain("Container instance")
    // A node at the top sits in its environment; one below it, on the path from there.
    expect(page).toContain(`>${deployed.live.name}</td>`)
    expect(page).toContain("Live / AWS / EKS")
    expect(page).toContain(`${deployed.model.elements.length} elements`)
  })

  it("adds a deployment element only where there is an environment for it", () => {
    expect(html).not.toContain("new=deployment_node")
  })

  it("inspects a row in the list and opens it in its own scope", () => {
    expect(html).toContain(`href="/?all=elements&element=${basket.id}"`)
    expect(html).toContain(`href="/?scope=${basket.id}"`)
  })

  it("marks the inspected element and counts it", () => {
    const page = render("elements", {
      selection: { type: "element", element: web },
    })
    expect(page).toContain('aria-current="true"')
    expect(page).toContain("1 selected")
  })

  it("filters by kind, parent, external and technology, and adds any kind", () => {
    for (const filter of [
      "kind",
      "parent",
      "internal or external",
      "technology",
    ]) {
      expect(html).toContain(`aria-label="Filter by ${filter}"`)
    }
    expect(html).toContain("Add element")
  })

  it("says so when the workspace is empty", () => {
    const page = render("elements", {
      model: { ...model, elements: [], relationships: [] },
    })
    expect(page).toContain("This workspace has no elements yet.")
  })
})

describe("all relationships", () => {
  const html = render("relationships")

  it("lists every relationship once, also those that leave a system", () => {
    expect(html).not.toContain('role="tab"')
    for (const r of model.relationships) {
      expect(html.split(`relationship=${r.id}"`).length - 1).toBe(1)
    }
    expect(html).toContain(pays.description!)
    expect(html).toContain(payments.name)
    expect(html).toContain(`${model.relationships.length} relationships`)
  })

  it("filters by source, target and technology, not by a direction", () => {
    expect(html).toContain('aria-label="Filter by source"')
    expect(html).toContain('aria-label="Filter by target"')
    expect(html).toContain('aria-label="Filter by technology"')
    expect(html).not.toContain("Filter by direction")
  })

  it("offers the technologies in alphabetical order", async () => {
    // The bookshop has one relationship over HTTPS and one over JDBC.
    const offered = await optionsOf(
      page("relationships"),
      "Filter by technology"
    )
    expect(offered.indexOf("HTTPS")).toBeGreaterThan(-1)
    expect(offered.indexOf("JDBC")).toBeGreaterThan(offered.indexOf("HTTPS"))
  })

  it("inspects a row in the list and starts a new one without a source", () => {
    expect(html).toContain(`href="/?all=relationships&relationship=${buys.id}"`)
    expect(html).toContain('href="/?all=relationships&new=relationship"')
    expect(html).not.toContain("source=")
  })

  it("marks the inspected relationship", () => {
    const page = render("relationships", {
      selection: { type: "relationship", relationship: buys },
    })
    expect(page).toContain('aria-current="true"')
  })

  it("says so when there is none", () => {
    const page = render("relationships", {
      model: { ...model, relationships: [] },
    })
    expect(page).toContain("This workspace has no relationships yet.")
  })
})
