import { describe, expect, it } from "vitest"

import { defaultName, VIEW_KINDS } from "./kinds"

describe("the kinds of view", () => {
  it("are listed as landscape, context, container and component", () => {
    expect(VIEW_KINDS.map((k) => k.kind)).toEqual([
      "system_landscape",
      "system_context",
      "container",
      "component",
    ])
  })

  it("name their section and their level where a new view chooses one", () => {
    expect(VIEW_KINDS.map((k) => k.section)).toEqual([
      "System landscape",
      "System context",
      "Containers",
      "Components",
    ])
    expect(VIEW_KINDS.map((k) => k.title)).toEqual([
      "System landscape",
      "System context",
      "Container diagram",
      "Component diagram",
    ])
  })

  it("are scoped to a software system, a container, or nothing", () => {
    expect(VIEW_KINDS.map((k) => k.scopeKind)).toEqual([
      null,
      "software_system",
      "software_system",
      "container",
    ])
  })
})

describe("the name a new view starts with", () => {
  it("follows the kind and the scope", () => {
    expect(defaultName("system_landscape", undefined)).toBe("System landscape")
    expect(defaultName("system_context", "Online Store")).toBe(
      "Online Store: context"
    )
    expect(defaultName("container", "Online Store")).toBe(
      "Online Store: containers"
    )
    expect(defaultName("component", "Order Service")).toBe(
      "Order Service: components"
    )
  })

  it("is empty while a scoped view has no scope yet", () => {
    expect(defaultName("container", undefined)).toBe("")
  })
})
