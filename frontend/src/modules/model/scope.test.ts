import { describe, expect, it } from "vitest"

import {
  breakdownOf,
  childKindsOf,
  childrenOf,
  elementRows,
  linkCounts,
  pathTo,
  relationshipRows,
  relationshipsOf,
  sharedNames,
  typeLabelOf,
} from "./scope"
import { bookshop, element, relationship } from "./testModel"

const shop = bookshop()
const { model, shopper, store, web, basket, database, payments } = shop
const { buys, stores, pays } = shop

describe("what is inside a scope", () => {
  it("is what sits directly in it, never what sits deeper", () => {
    expect(childrenOf(model, store.id)).toEqual([web, database])
    expect(childrenOf(model, web.id)).toEqual([basket])
    expect(childrenOf(model, basket.id)).toEqual([])
  })

  it("can only be of the kinds C4 puts there; people and components hold nothing", () => {
    const kinds = (kind: Parameters<typeof childKindsOf>[0]) =>
      childKindsOf(kind).map((k) => k.kind)
    expect(kinds("software_system")).toEqual(["container"])
    expect(kinds("container")).toEqual(["component"])
    expect(kinds("person")).toEqual([])
    expect(kinds("component")).toEqual([])
  })

  it("names an element by its container type where it has one, else by its kind", () => {
    expect(typeLabelOf(database)).toBe("Database")
    expect(typeLabelOf(web)).toBe("Container")
    expect(typeLabelOf(shopper)).toBe("Person")
  })

  it("leads from the top down to an element's parent", () => {
    expect(pathTo(model, basket.id)).toEqual([store, web])
    expect(pathTo(model, store.id)).toEqual([])
  })
})

describe("the rows of an element table", () => {
  const rows = [web, database]

  it("counts the relationships at each element", () => {
    const counts = linkCounts(model)
    expect(counts.get(web.id)).toBe(2)
    expect(counts.get(database.id)).toBe(1)
    expect(counts.get(store.id)).toBeUndefined()
  })

  it("searches name, technology and type together with the type filter", () => {
    expect(elementRows(rows, "postgres", "", null)).toEqual([database])
    expect(elementRows(rows, "", "Database", null)).toEqual([database])
    expect(elementRows(rows, "web", "Database", null)).toEqual([])
    expect(elementRows(rows, "  ", "", null)).toEqual(rows)
  })

  it("sorts by name or technology, either way, and otherwise keeps the model's order", () => {
    const by = (key: "name" | "technology", descending: boolean) =>
      elementRows(rows, "", "", { key, descending }).map((e) => e.name)
    expect(by("name", false)).toEqual(["Orders DB", "Web App"])
    expect(by("name", true)).toEqual(["Web App", "Orders DB"])
    expect(by("technology", false)).toEqual(["Orders DB", "Web App"])
    expect(elementRows(rows, "", "", null)).toEqual(rows)
  })
})

describe("the relationships of a scope", () => {
  const ids = (scope: string, deep: boolean) =>
    relationshipsOf(model, scope, deep).map((row) => [
      row.relationship.id,
      row.direction,
    ])

  it("are, by default, only those at the element itself", () => {
    expect(ids(store.id, false)).toEqual([])
    expect(ids(web.id, false)).toEqual([
      [buys.id, "incoming"],
      [stores.id, "outgoing"],
    ])
  })

  it("include, on request, those of everything inside, each once", () => {
    // Web App -> Orders DB has both ends inside the store: one row, not two.
    expect(ids(store.id, true)).toEqual([
      [buys.id, "incoming"],
      [stores.id, "internal"],
      [pays.id, "outgoing"],
    ])
  })

  it("are filtered by search over both ends and the label, by direction and by technology", () => {
    const all = relationshipsOf(model, store.id, true)
    const name = (id: string) =>
      model.elements.find((e) => e.id === id)?.name ?? ""
    const found = (
      ...args: [string, "" | "incoming" | "outgoing" | "internal", string]
    ) => relationshipRows(all, name, ...args).map((row) => row.relationship.id)
    expect(found("payment", "", "")).toEqual([pays.id])
    expect(found("READS", "", "")).toEqual([stores.id])
    expect(found("", "incoming", "")).toEqual([buys.id])
    expect(found("", "", "HTTPS")).toEqual([buys.id])
    expect(found("shopper", "outgoing", "")).toEqual([])
  })
})

describe("names and breakdown", () => {
  it("knows which names more than one element goes by", () => {
    const api = element("container", "API", { parent: store.id })
    const other = element("software_system", "Other")
    const twin = element("container", "API", { parent: other.id })
    const shared = sharedNames({
      ...model,
      elements: [...model.elements, api, other, twin],
      relationships: [relationship(api, twin)],
    })
    expect([...shared]).toEqual(["API"])
  })

  it("counts containers by type, the unspecified ones as such, most first", () => {
    const cache = element("container", "Cache", { containerType: "database" })
    expect(breakdownOf([web, database, cache])).toEqual([
      ["Database", 2],
      ["Not specified", 1],
    ])
    expect(payments.kind).toBe("software_system")
  })
})
