import { describe, expect, it } from "vitest"

import { deeperViews, zoomKindOf, zoomLabel } from "./zoom"
import { shop, view } from "./testViews"

describe("zooming in", () => {
  it("goes from a software system to its containers and from a container to its components", () => {
    expect(zoomKindOf("software_system")).toBe("container")
    expect(zoomKindOf("container")).toBe("component")
  })

  it("goes no deeper from a person or a component, nor from deployment", () => {
    expect(zoomKindOf("person")).toBeNull()
    expect(zoomKindOf("component")).toBeNull()
    expect(zoomKindOf("deployment_node")).toBeNull()
  })

  it("names the action after the views it leads to", () => {
    expect(zoomLabel("software_system")).toBe("Containers")
    expect(zoomLabel("container")).toBe("Components")
    expect(zoomLabel("person")).toBeNull()
  })
})

describe("the views deeper than an element", () => {
  const { store, orders, backOffice, shopper } = shop()

  it("are the container views scoped to a system, by name", () => {
    const views = [
      view("container", "Online Store: containers B", store),
      view("system_context", "Online Store: context", store),
      view("container", "Back Office: containers", backOffice),
      view("container", "Online Store: containers A", store),
      view("component", "Order Service: components", orders),
    ]
    expect(deeperViews(views, store).map((v) => v.name)).toEqual([
      "Online Store: containers A",
      "Online Store: containers B",
    ])
  })

  it("are the component views scoped to a container", () => {
    const views = [
      view("container", "Online Store: containers", store),
      view("component", "Order Service: components", orders),
    ]
    expect(deeperViews(views, orders).map((v) => v.name)).toEqual([
      "Order Service: components",
    ])
  })

  it("are none for a person", () => {
    const views = [view("system_landscape", "Landscape")]
    expect(deeperViews(views, shopper)).toEqual([])
  })
})
