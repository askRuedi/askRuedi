import { describe, expect, it } from "vitest"

import type { View } from "@/api/types"
import {
  hrefFromElement,
  matchingViews,
  strippedViewsNote,
  viewKindsFor,
  viewsOfElement,
} from "./ofElement"

const view = (id: string, kind: View["kind"], scope: string | null): View => ({
  id,
  workspace: "acme",
  kind,
  scope,
  name: `View ${id}`,
  description: null,
  createdAt: "",
  updatedAt: "",
  version: 1,
})

const landscape = view("landscape", "system_landscape", null)
const context = view("context", "system_context", "shop")
const containers = view("containers", "container", "shop")
const components = view("components", "component", "orders")

describe("the views of one element", () => {
  it("are those about it and the others that show it, each in one group only", () => {
    const { scoped, containing } = viewsOfElement(
      [landscape, context, containers],
      "shop"
    )
    // The context view is about the shop and shows it: it counts as about it.
    expect(scoped).toEqual([context, containers])
    expect(containing).toEqual([landscape])
  })

  it("open with the element selected, unless it is the view's frame", () => {
    expect(hrefFromElement("acme", landscape, "shop")).toBe(
      "/w/acme/views?view=landscape&element=shop"
    )
    expect(hrefFromElement("acme", context, "shop")).toBe(
      "/w/acme/views?view=context&element=shop"
    )
    expect(hrefFromElement("acme", containers, "shop")).toBe(
      "/w/acme/views?view=containers"
    )
  })

  it("can be started for the kinds whose scope the element can be", () => {
    const kinds = (kind: Parameters<typeof viewKindsFor>[0]) =>
      viewKindsFor(kind).map((k) => k.kind)
    expect(kinds("software_system")).toEqual(["system_context", "container"])
    expect(kinds("container")).toEqual(["component"])
    expect(kinds("person")).toEqual([])
    expect(kinds(undefined)).toEqual([])
  })

  it("are searched by name and filtered by kind together", () => {
    const all = [landscape, context, containers]
    expect(matchingViews(all, "CONT", "")).toEqual([context, containers])
    expect(matchingViews(all, "cont", "container")).toEqual([containers])
    expect(matchingViews(all, "", "")).toEqual(all)
  })
})

describe("what deleting elements takes off other views", () => {
  it("counts each view once that shows any of them and is not deleted itself", () => {
    // The shop and its order service go; the views scoped to either go with them.
    const going = ["shop", "orders"]
    expect(
      strippedViewsNote([landscape, context, landscape, components], going)
    ).toBe("It is also taken off 1 other view.")
    expect(strippedViewsNote([context, components], going)).toBeNull()
  })
})
