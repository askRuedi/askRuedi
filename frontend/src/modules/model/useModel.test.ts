import { describe, expect, it } from "vitest"

import { bookshop, deployedBookshop, group } from "./testModel"
import { selectionOf } from "./useModel"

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
    expect(at("new=software_system&location=external")).toEqual({
      type: "new",
      what: "software_system",
      location: "external",
    })
    expect(at("new=nonsense")).toEqual({ type: "none" })
  })
})
