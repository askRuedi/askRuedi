import { describe, expect, it } from "vitest"

import { creatingOf, viewHref, viewsSelectionOf } from "./useViews"

const at = (search: string) => viewsSelectionOf(new URLSearchParams(search))

describe("the selection in the address", () => {
  it("is nothing without parameters", () => {
    expect(at("")).toEqual({ type: "none" })
  })

  it("opens a view, with nothing selected on it", () => {
    expect(at("view=v")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "nothing" },
    })
  })

  it("selects an element, a relationship or a line on the open view", () => {
    expect(at("view=v&element=e")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "element", id: "e" },
    })
    expect(at("view=v&relationship=r")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "relationship", id: "r" },
    })
    expect(at("view=v&line=derived:a:b")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "line", id: "derived:a:b" },
    })
    expect(at("view=v&line=derived%3Aa%3Ab")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "line", id: "derived:a:b" },
    })
  })

  it("starts a relationship from a card of the open view", () => {
    expect(at("view=v&new=relationship&source=e")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "newRelationship", source: "e" },
    })
  })

  it("ignores a selection without a view", () => {
    expect(at("element=e")).toEqual({ type: "none" })
  })

  it("starts a new view of a kind, with a scope if given", () => {
    expect(at("new=system_landscape")).toEqual({
      type: "new",
      kind: "system_landscape",
    })
    expect(at("new=container&scope=s")).toEqual({
      type: "new",
      kind: "container",
      scope: "s",
    })
  })

  it("knows no other kind of new view", () => {
    expect(at("new=bogus")).toEqual({ type: "none" })
    expect(at("new=relationship")).toEqual({ type: "none" })
  })

  it("lets the open view win over a new one", () => {
    expect(at("view=v&new=container")).toEqual({
      type: "view",
      viewId: "v",
      on: { type: "nothing" },
    })
  })
})

describe("the address of a view", () => {
  it("is the view alone, or with what is selected on it", () => {
    expect(viewHref("acme", "v")).toBe("/w/acme/views?view=v")
    expect(viewHref("acme", "v", { type: "nothing" })).toBe(
      "/w/acme/views?view=v"
    )
    expect(viewHref("acme", "v", { type: "element", id: "e" })).toBe(
      "/w/acme/views?view=v&element=e"
    )
    expect(viewHref("acme", "v", { type: "relationship", id: "r" })).toBe(
      "/w/acme/views?view=v&relationship=r"
    )
  })

  it("encodes what it carries", () => {
    expect(viewHref("a b", "v 1", { type: "line", id: "derived:a:b" })).toBe(
      "/w/a%20b/views?view=v+1&line=derived%3Aa%3Ab"
    )
    expect(
      viewHref("acme", "v", { type: "newRelationship", source: "e" })
    ).toBe("/w/acme/views?view=v&new=relationship&source=e")
  })

  it("reads back as the selection it was made from", () => {
    const on = { type: "line", id: "derived:a:b" } as const
    const query = viewHref("acme", "v", on).split("?")[1]
    expect(at(query)).toEqual({ type: "view", viewId: "v", on })
  })
})

describe("the view being created", () => {
  const creating = (search: string) => creatingOf(new URLSearchParams(search))

  it("is named by its kind, with what it is about", () => {
    expect(creating("new=container&scope=s")).toEqual({
      kind: "container",
      scope: "s",
    })
    expect(creating("new=system_landscape")).toEqual({
      kind: "system_landscape",
    })
  })

  it("can be started over an open view, which stays open", () => {
    expect(creating("view=v&new=component")).toEqual({ kind: "component" })
    expect(at("view=v&new=component").type).toBe("view")
  })

  it("is none without a kind of view: a new relationship is not one", () => {
    expect(creating("view=v")).toBeNull()
    expect(creating("view=v&new=relationship&source=e")).toBeNull()
  })
})
