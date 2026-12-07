import { describe, expect, it } from "vitest"

import type { Element } from "@/api/types"
import { labelsOf } from "./choices"
import {
  allRelationships,
  breakdownOf,
  childKindsOf,
  childrenOf,
  elementRows,
  linkCounts,
  NO_ELEMENT_FILTER,
  NO_RELATIONSHIP_FILTER,
  pathTo,
  relationshipRows,
  relationshipsOf,
  sharedNames,
  staticElements,
  typeLabelOf,
  type ElementFilter,
  type ElementSortKey,
  type RelationshipFilter,
  type RelationshipRow,
  type RelationshipSortKey,
  type Sort,
} from "./scope"
import { bookshop, deployedBookshop, element, relationship } from "./testModel"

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

  const only = (filter: Partial<ElementFilter>) => ({
    ...NO_ELEMENT_FILTER,
    ...filter,
  })

  it("searches name, technology and type together with the type filter", () => {
    expect(elementRows(rows, only({ query: "postgres" }), null)).toEqual([
      database,
    ])
    expect(elementRows(rows, only({ type: "Database" }), null)).toEqual([
      database,
    ])
    expect(
      elementRows(rows, only({ query: "web", type: "Database" }), null)
    ).toEqual([])
    expect(elementRows(rows, only({ query: "  " }), null)).toEqual(rows)
  })

  it("sorts by name or technology, either way, and otherwise keeps the model's order", () => {
    const by = (key: "name" | "technology", descending: boolean) =>
      elementRows(rows, NO_ELEMENT_FILTER, { key, descending }).map(
        (e) => e.name
      )
    expect(by("name", false)).toEqual(["Orders DB", "Web App"])
    expect(by("name", true)).toEqual(["Web App", "Orders DB"])
    expect(by("technology", false)).toEqual(["Orders DB", "Web App"])
    expect(elementRows(rows, NO_ELEMENT_FILTER, null)).toEqual(rows)
  })
})

describe("the rows of a list across the model", () => {
  const all = staticElements(model)
  const labels = labelsOf(model)
  const parentPathOf = (e: Element) =>
    (e.parent ? labels.get(e.parent) : null) ?? ""
  const names = (
    filter: Partial<ElementFilter>,
    sort: Sort<ElementSortKey> | null = null
  ) =>
    elementRows(
      all,
      { ...NO_ELEMENT_FILTER, ...filter },
      sort,
      parentPathOf
    ).map((e) => e.name)

  it("holds every kind of the static model, and nothing of a deployment", () => {
    expect(new Set(all.map((e) => e.kind))).toEqual(
      new Set(["person", "software_system", "container", "component"])
    )
    const deployed = deployedBookshop().model
    expect(staticElements(deployed).map((e) => e.kind)).not.toContain(
      "deployment_node"
    )
    expect(staticElements(deployed).length).toBeLessThan(
      deployed.elements.length
    )
  })

  it("filters by kind, parent, external and technology, alone and together", () => {
    expect(names({ kind: "container" }).sort()).toEqual([
      "Orders DB",
      "Web App",
    ])
    expect(names({ parent: web.id })).toEqual([basket.name])
    expect(names({ external: "external" })).toEqual([
      shopper.name,
      payments.name,
    ])
    expect(names({ technology: "PostgreSQL" })).toEqual(["Orders DB"])
    expect(
      names({ kind: "container", parent: store.id, query: "web" })
    ).toEqual(["Web App"])
    expect(names({ kind: "person", parent: store.id })).toEqual([])
  })

  it("finds an element by its description and by where it sits", () => {
    const described = { ...web, description: "Serves the storefront" }
    expect(
      elementRows(
        [described, database],
        { ...NO_ELEMENT_FILTER, query: "storefront" },
        null
      )
    ).toEqual([described])
    // The basket sits inside the web app: the path finds it, its own name does not say so.
    expect(names({ query: "web app" })).toContain(basket.name)
  })

  it("sorts by kind and by parent", () => {
    expect(names({}, { key: "kind", descending: false })[0]).toBe(basket.name)
    expect(names({}, { key: "parent", descending: true })[0]).toBe(basket.name)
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

  const name = (id: string) =>
    model.elements.find((e) => e.id === id)?.name ?? ""
  const found = (
    rows: RelationshipRow[],
    filter: Partial<RelationshipFilter>
  ) =>
    relationshipRows(model, rows, name, {
      ...NO_RELATIONSHIP_FILTER,
      ...filter,
    }).map((row) => row.relationship.id)

  it("are filtered by search over both ends and the label, by direction and by technology", () => {
    const all = relationshipsOf(model, store.id, true)
    expect(found(all, { query: "payment" })).toEqual([pays.id])
    expect(found(all, { query: "READS" })).toEqual([stores.id])
    expect(found(all, { direction: "incoming" })).toEqual([buys.id])
    expect(found(all, { technology: "HTTPS" })).toEqual([buys.id])
    expect(found(all, { query: "shopper", direction: "outgoing" })).toEqual([])
  })
})

describe("the relationships of the whole workspace", () => {
  const all = allRelationships(model)
  const name = (id: string) =>
    model.elements.find((e) => e.id === id)?.name ?? ""
  const found = (
    filter: Partial<RelationshipFilter>,
    sort: Sort<RelationshipSortKey> | null = null
  ) =>
    relationshipRows(
      model,
      all,
      name,
      { ...NO_RELATIONSHIP_FILTER, ...filter },
      sort
    ).map((row) => row.relationship.id)

  it("are every relationship once, also those between systems, with no direction", () => {
    expect(all.map((row) => row.relationship.id)).toEqual(
      model.relationships.map((r) => r.id)
    )
    expect(new Set(found({})).size).toBe(model.relationships.length)
    expect(all.every((row) => row.direction === undefined)).toBe(true)
    // The basket, deep inside the store, charges through another system.
    expect(found({})).toContain(pays.id)
  })

  it("are filtered by source and target, an element standing for what is inside it", () => {
    expect(found({ source: web.id }).sort()).toEqual(
      [pays.id, stores.id].sort()
    )
    expect(found({ source: store.id }).sort()).toEqual(
      [pays.id, stores.id].sort()
    )
    expect(found({ target: store.id }).sort()).toEqual(
      [buys.id, stores.id].sort()
    )
    expect(found({ source: store.id, target: payments.id })).toEqual([pays.id])
  })

  it("combine the ends with technology and search", () => {
    expect(found({ target: store.id, technology: "HTTPS" })).toEqual([buys.id])
    expect(found({ source: store.id, query: "reads" })).toEqual([stores.id])
    expect(found({ source: shopper.id, technology: "JDBC" })).toEqual([])
  })

  it("are sorted by an end, either way", () => {
    const sources = (descending: boolean) =>
      found({}, { key: "source", descending }).map((id) =>
        name(model.relationships.find((r) => r.id === id)!.source)
      )
    expect(sources(false)).toEqual([...sources(false)].sort())
    expect(sources(true)).toEqual([...sources(false)].reverse())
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
