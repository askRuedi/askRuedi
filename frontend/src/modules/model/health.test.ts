import { describe, expect, it } from "vitest"

import { filterFindings, isStale, NO_FINDING_FILTER, targetOf } from "./health"
import { finding, report } from "./testHealth"
import { bookshop } from "./testModel"
import { inventoryHref, scopeHref } from "./useModel"

const shop = bookshop()
const { model, web, buys } = shop

describe("narrowing the findings", () => {
  const all = report(shop)
  const ids = (filter: Partial<typeof NO_FINDING_FILTER>) =>
    filterFindings(all, { ...NO_FINDING_FILTER, ...filter }).map((f) => f.rule)

  it("keeps the report's order and everything without a filter", () => {
    expect(ids({})).toEqual(all.findings.map((f) => f.rule))
  })

  it("narrows by severity and by rule, together", () => {
    expect(ids({ severity: "suggestion" })).toEqual(["unconnected_element"])
    expect(ids({ rule: "missing_technology" })).toEqual(["missing_technology"])
    expect(ids({ severity: "suggestion", rule: "missing_technology" })).toEqual(
      []
    )
  })

  it("narrows by the rule's category", () => {
    const both = report(shop, [
      finding("deprecated_technology_in_use", { technology: "jdbc" }),
      finding("missing_technology", { element: web.id }),
    ])
    expect(
      filterFindings(both, {
        ...NO_FINDING_FILTER,
        category: "Technology",
      }).map((f) => f.rule)
    ).toEqual(["deprecated_technology_in_use"])
  })

  it("searches the rule's title, the subject, the view and the detail", () => {
    expect(ids({ query: "TECHNOLOGY" })).toEqual(["missing_technology"])
    expect(ids({ query: "shopper" })).toEqual([
      "missing_relationship_description",
    ])
    expect(ids({ query: "containers" })).toEqual(["element_missing_from_view"])
    expect(ids({ query: "nothing like it" })).toEqual([])
  })
})

describe("what a finding is about", () => {
  it("opens an element in its own scope and a relationship in the list of all", () => {
    expect(
      targetOf(finding("missing_technology", { element: web.id }))
    ).toEqual({ what: "element", to: scopeHref(web.id) })
    expect(
      targetOf(
        finding("missing_relationship_description", { relationship: buys.id })
      )
    ).toEqual({
      what: "relationship",
      to: inventoryHref("relationships", { relationship: buys.id }),
    })
  })

  it("is stale once the model no longer has it", () => {
    expect(
      isStale(finding("missing_technology", { element: web.id }), model)
    ).toBe(false)
    expect(
      isStale(finding("missing_technology", { element: "gone" }), model)
    ).toBe(true)
    expect(
      isStale(
        finding("missing_relationship_description", { relationship: "gone" }),
        model
      )
    ).toBe(true)
  })

  it("is stale once the catalogue no longer has its technology, and not while the catalogue is unknown", () => {
    const about = finding("deprecated_technology_in_use", {
      technology: "jdbc",
    })
    expect(isStale(about, model, [{ id: "jdbc" }])).toBe(false)
    expect(isStale(about, model, [])).toBe(true)
    expect(isStale(about, model)).toBe(false)
  })
})
