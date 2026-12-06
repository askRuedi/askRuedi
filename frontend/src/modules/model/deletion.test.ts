import { describe, expect, it } from "vitest"

import { closesSelection, whatGoesWith, whatGoesWithEnvironment } from "./deletion"
import type { Selection } from "./useModel"
import { bookshop, deployedBookshop, group } from "./testModel"

describe("what a delete takes with it", () => {
  const { model, store, web, basket, support } = bookshop()

  it("counts what is inside and the relationships that touch any of it", () => {
    expect(whatGoesWith(model, store.id)).toBe(
      "This also deletes 2 containers, 1 component and 3 relationships."
    )
    expect(whatGoesWith(model, web.id)).toBe(
      "This also deletes 1 component and 3 relationships."
    )
  })

  it("counts the groups of what goes", () => {
    const withGroups = {
      ...model,
      groups: [
        group("Storefront", store),
        group("Layers", web),
        group("Big Bank"),
      ],
    }
    expect(whatGoesWith(withGroups, store.id)).toBe(
      "This also deletes 2 containers, 1 component, 2 groups and 3 relationships."
    )
    expect(whatGoesWith(withGroups, web.id)).toBe(
      "This also deletes 1 component, 1 group and 3 relationships."
    )
  })

  it("uses the singular for one", () => {
    expect(whatGoesWith(model, basket.id)).toBe(
      "This also deletes 1 relationship."
    )
  })

  it("is nothing when the element stands alone", () => {
    expect(whatGoesWith(model, support.id)).toBeNull()
    expect(whatGoesWith(model, "not-in-the-model")).toBeNull()
  })
})

describe("what a delete takes with it in a deployment", () => {
  const { model, live, staging, aws, eks, web, store, support } =
    deployedBookshop()

  it("counts the instances of a container that goes, and their relationships", () => {
    expect(whatGoesWith(model, web.id)).toBe(
      "This also deletes 1 component, 1 container instance and 4 relationships."
    )
    expect(whatGoesWith(model, store.id)).toBe(
      "This also deletes 2 containers, 1 component, 1 container instance and 4 relationships."
    )
  })

  it("counts what is inside a deployment node", () => {
    expect(whatGoesWith(model, aws.id)).toBe(
      "This also deletes 1 deployment node, 1 infrastructure node, 1 container instance and 1 relationship."
    )
    expect(whatGoesWith(model, eks.id)).toBe(
      "This also deletes 1 container instance and 1 relationship."
    )
  })

  it("counts everything in an environment", () => {
    expect(whatGoesWithEnvironment(model, live.id)).toBe(
      "This also deletes 2 deployment nodes, 1 infrastructure node, 1 container instance and 1 relationship."
    )
    expect(whatGoesWithEnvironment(model, staging.id)).toBe(
      "This also deletes 1 deployment node."
    )
    expect(
      whatGoesWithEnvironment({ ...model, elements: [support] }, live.id)
    ).toBeNull()
  })
})

describe("whether a delete from the tree closes what the details pane has open", () => {
  const d = deployedBookshop()
  const storefront = group("Storefront", d.store)
  const model = { ...d.model, groups: [storefront] }
  const node = (type: "element" | "group" | "environment", id: string) => ({
    type,
    id,
  })
  const open = (selection: Selection) => selection

  it("closes what goes with the deleted element, and only that", () => {
    const deleting = node("element", d.store.id)
    for (const gone of [
      open({ type: "element", element: d.store }),
      open({ type: "element", element: d.basket }),
      open({ type: "element", element: d.webInstance }),
      open({ type: "relationship", relationship: d.buys }),
      open({ type: "group", group: storefront }),
      open({ type: "new", what: "container", parent: d.store.id }),
      open({ type: "new", what: "relationship", source: d.web.id }),
    ]) {
      expect(closesSelection(model, deleting, gone), JSON.stringify(gone)).toBe(true)
    }
    for (const stays of [
      open({ type: "none" }),
      open({ type: "element", element: d.support }),
      open({ type: "element", element: d.aws }),
      open({ type: "environment", environment: d.live }),
      open({ type: "new", what: "person" }),
      open({ type: "new", what: "software_system", location: "external" }),
    ]) {
      expect(closesSelection(model, deleting, stays), JSON.stringify(stays)).toBe(false)
    }
  })

  it("closes a deleted group and a new member of it, not its members", () => {
    const deleting = node("group", storefront.id)
    expect(closesSelection(model, deleting, open({ type: "group", group: storefront }))).toBe(true)
    expect(
      closesSelection(model, deleting, open({ type: "new", what: "container", parent: d.store.id, group: storefront.id }))
    ).toBe(true)
    expect(closesSelection(model, deleting, open({ type: "element", element: d.web }))).toBe(false)
  })

  it("closes what was in a deleted environment, not what was deployed there", () => {
    const deleting = node("environment", d.live.id)
    expect(closesSelection(model, deleting, open({ type: "environment", environment: d.live }))).toBe(true)
    expect(closesSelection(model, deleting, open({ type: "element", element: d.eks }))).toBe(true)
    expect(closesSelection(model, deleting, open({ type: "relationship", relationship: d.forwards }))).toBe(true)
    expect(
      closesSelection(model, deleting, open({ type: "new", what: "deployment_node", environment: d.live.id }))
    ).toBe(true)
    expect(closesSelection(model, deleting, open({ type: "element", element: d.web }))).toBe(false)
    expect(closesSelection(model, deleting, open({ type: "element", element: d.laptop }))).toBe(false)
  })
})
