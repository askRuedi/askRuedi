import { describe, expect, it } from "vitest"

import { deletedViewsNote } from "./DeletionNote"
import { shop, view } from "./testViews"

describe("the views that go with an element", () => {
  const { store, orders, web } = shop()
  const views = [
    view("container", "Online Store: containers", store),
    view("component", "Order Service: components", orders),
    view("system_landscape", "Landscape"),
  ]

  it("are counted by their scope among everything that goes", () => {
    expect(deletedViewsNote(views, [store.id, orders.id, web.id])).toBe(
      "This also deletes 2 views."
    )
  })

  it("say 1 view for one", () => {
    expect(deletedViewsNote(views, [orders.id])).toBe(
      "This also deletes 1 view."
    )
  })

  it("are nothing when none is scoped to what goes", () => {
    expect(deletedViewsNote(views, [web.id])).toBeNull()
    expect(deletedViewsNote([], [store.id])).toBeNull()
  })
})
