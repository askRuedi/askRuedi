import { describe, expect, it } from "vitest"

import { bookshop, deployedBookshop, group } from "./testModel"
import {
  inspectedOf,
  inventoryHref,
  inventoryOf,
  scopeHref,
  scopeOf,
  selectionOf,
} from "./useModel"

const { model, store, web, buys } = bookshop()
const at = (search: string) => selectionOf(model, new URLSearchParams(search))

describe("the selection in the address", () => {
  it("is nothing without parameters, or while the model is loading", () => {
    expect(at("")).toEqual({ type: "none" })
    expect(
      selectionOf(undefined, new URLSearchParams(`element=${web.id}`))
    ).toEqual({ type: "none" })
  })

  it("finds the selected element", () => {
    expect(at(`element=${web.id}`)).toEqual({ type: "element", element: web })
  })

  it("finds the selected relationship", () => {
    expect(at(`relationship=${buys.id}`)).toEqual({
      type: "relationship",
      relationship: buys,
    })
  })

  it("says when the selected thing is gone", () => {
    expect(at("element=deleted-id")).toEqual({
      type: "missing",
      what: "element",
    })
    expect(at("relationship=deleted-id")).toEqual({
      type: "missing",
      what: "relationship",
    })
  })

  it("finds the selected group, and says when it is gone", () => {
    const storefront = group("Storefront", store)
    const withGroup = { ...model, groups: [storefront] }
    expect(
      selectionOf(withGroup, new URLSearchParams(`group=${storefront.id}`))
    ).toEqual({ type: "group", group: storefront })
    expect(at("group=deleted-id")).toEqual({ type: "missing", what: "group" })
  })

  it("starts a group, and an element inside a group", () => {
    expect(at(`new=group&parent=${store.id}`)).toEqual({
      type: "new",
      what: "group",
      parent: store.id,
    })
    expect(at("new=group")).toEqual({ type: "new", what: "group" })
    expect(at(`new=container&parent=${store.id}&group=g1`)).toEqual({
      type: "new",
      what: "container",
      parent: store.id,
      group: "g1",
    })
  })

  it("finds the selected environment, and starts one and a node in it", () => {
    const deployed = deployedBookshop()
    const of = (search: string) =>
      selectionOf(deployed.model, new URLSearchParams(search))
    expect(of(`environment=${deployed.live.id}`)).toEqual({
      type: "environment",
      environment: deployed.live,
    })
    expect(of("environment=deleted-id")).toEqual({
      type: "missing",
      what: "environment",
    })
    expect(of("new=environment")).toEqual({ type: "new", what: "environment" })
    expect(of(`new=deployment_node&environment=${deployed.live.id}`)).toEqual({
      type: "new",
      what: "deployment_node",
      environment: deployed.live.id,
    })
    expect(of(`new=container_instance&parent=${deployed.eks.id}`)).toEqual({
      type: "new",
      what: "container_instance",
      parent: deployed.eks.id,
    })
  })

  it("starts a relationship from an element", () => {
    expect(at(`new=relationship&source=${web.id}`)).toEqual({
      type: "new",
      what: "relationship",
      source: web.id,
    })
  })

  it("reads what to create and where from the address", () => {
    expect(at(`new=container&parent=${store.id}`)).toEqual({
      type: "new",
      what: "container",
      parent: store.id,
    })
    expect(at("new=software_system&external=true")).toEqual({
      type: "new",
      what: "software_system",
      external: true,
    })
    expect(at("new=nonsense")).toEqual({ type: "none" })
  })
})

describe("the scope in the address", () => {
  const { model, shopper, store, web, basket, buys } = bookshop()
  const scope = (search: string) => {
    const params = new URLSearchParams(search)
    return scopeOf(model, params, selectionOf(model, params))
  }
  const inElement = (element: unknown) => ({ type: "element", element })

  it("is the whole model without parameters", () => {
    expect(scope("")).toEqual({ type: "root" })
  })

  it("is the element the address names, whatever is selected in it", () => {
    expect(scope(`scope=${store.id}`)).toEqual(inElement(store))
    expect(scope(`scope=${store.id}&element=${web.id}`)).toEqual(
      inElement(store)
    )
    expect(scope(`scope=${store.id}&relationship=${buys.id}`)).toEqual(
      inElement(store)
    )
  })

  it("says when the element it names is gone", () => {
    expect(scope("scope=deleted-id")).toEqual({ type: "missing" })
  })

  it("follows a selection that comes without one: an element is shown where it sits", () => {
    // As a link from Views or the search arrives.
    expect(scope(`element=${web.id}`)).toEqual(inElement(store))
    expect(scope(`element=${basket.id}`)).toEqual(inElement(web))
    expect(scope(`element=${shopper.id}`)).toEqual(inElement(shopper))
    expect(scope(`relationship=${buys.id}`)).toEqual(inElement(shopper))
    expect(scope(`new=container&parent=${store.id}`)).toEqual(inElement(store))
    expect(scope(`new=relationship&source=${web.id}`)).toEqual(inElement(web))
    expect(scope("new=person")).toEqual({ type: "root" })
  })

  it("is what the details show until something else is selected", () => {
    const params = new URLSearchParams(`scope=${store.id}`)
    const none = selectionOf(model, params)
    expect(inspectedOf(none, scopeOf(model, params, none))).toEqual(
      inElement(store)
    )
    const picked = selectionOf(model, new URLSearchParams(`element=${web.id}`))
    expect(inspectedOf(picked, inElement(store) as never)).toEqual(
      inElement(web)
    )
    expect(inspectedOf(none, { type: "root" })).toEqual({ type: "none" })
  })

  it("is written with its tab and what is selected; without a scope there is no tab", () => {
    expect(scopeHref(store.id)).toBe(`?scope=${store.id}`)
    expect(scopeHref(store.id, "relationships", { relationship: "r1" })).toBe(
      `?scope=${store.id}&tab=relationships&relationship=r1`
    )
    expect(scopeHref(null, "overview")).toBe("?")
  })
})

describe("a list across the workspace in the address", () => {
  const params = (search: string) => new URLSearchParams(search)
  const scopeAt = (search: string) =>
    scopeOf(model, params(search), selectionOf(model, params(search)))

  it("is named by `all`, and by nothing else", () => {
    expect(inventoryOf(params("all=elements"))).toBe("elements")
    expect(inventoryOf(params("all=relationships"))).toBe("relationships")
    expect(inventoryOf(params("all=health"))).toBe("health")
    expect(inventoryOf(params("all=everything"))).toBeNull()
    expect(inventoryOf(params(""))).toBeNull()
  })

  it("keeps the health page the place while a finding is selected", () => {
    expect(scopeAt("all=health&finding=missing_technology:x")).toEqual({
      type: "root",
    })
    expect(inventoryHref("health", { finding: "a:b" })).toBe(
      "?all=health&finding=a%3Ab"
    )
  })

  it("gives way to a scope the address names as well", () => {
    expect(inventoryOf(params(`all=elements&scope=${store.id}`))).toBeNull()
  })

  it("stays the place while something in it is selected or started", () => {
    // Without the list the same selection would move the scope to where the thing sits.
    expect(scopeAt(`element=${web.id}`).type).toBe("element")
    expect(scopeAt(`all=elements&element=${web.id}`)).toEqual({ type: "root" })
    expect(scopeAt(`all=relationships&relationship=${buys.id}`)).toEqual({
      type: "root",
    })
    expect(scopeAt(`all=elements&new=container&parent=${store.id}`)).toEqual({
      type: "root",
    })
    expect(
      selectionOf(model, params(`all=elements&element=${web.id}`))
    ).toEqual({ type: "element", element: web })
  })

  it("starts a relationship without a source", () => {
    expect(
      selectionOf(model, params("all=relationships&new=relationship"))
    ).toEqual({ type: "new", what: "relationship", source: undefined })
  })

  it("writes its address with what is selected", () => {
    expect(inventoryHref("elements")).toBe("?all=elements")
    expect(inventoryHref("relationships", { relationship: "r1" })).toBe(
      "?all=relationships&relationship=r1"
    )
  })
})
