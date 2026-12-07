import { beforeEach, describe, expect, it, vi } from "vitest"

import { shop, view } from "./testViews"
import { viewHit } from "./search"
import { viewHref } from "./useViews"

const { list, read } = vi.hoisted(() => ({ list: vi.fn(), read: vi.fn() }))
vi.mock("@/api/client", () => ({
  api: { views: () => ({ list }), model: () => ({ read }) },
  isApiError: () => false,
}))

describe("a view as a search hit", () => {
  const { store } = shop()

  it("has the view's name for label and the kind and scope for hint", () => {
    const containers = view("container", "Online Store: containers", store)
    expect(viewHit("acme", containers, "Online Store")).toEqual({
      id: containers.id,
      label: "Online Store: containers",
      hint: "Container diagram · Online Store",
      to: viewHref("acme", containers.id),
    })
  })

  it("names the three kinds with a scope", () => {
    expect(viewHit("acme", view("system_context", "c", store), "X").hint).toBe(
      "System context · X"
    )
    expect(viewHit("acme", view("component", "c", store), "X").hint).toBe(
      "Component diagram · X"
    )
  })

  it("calls a landscape the system landscape, with no scope", () => {
    expect(viewHit("acme", view("system_landscape", "L")).hint).toBe(
      "System landscape"
    )
  })

  it("is the kind alone when the scope cannot be found", () => {
    expect(viewHit("acme", view("container", "c", store), undefined).hint).toBe(
      "Container diagram"
    )
  })
})

describe("searching views", () => {
  beforeEach(() => {
    list.mockReset()
    read.mockReset()
  })

  it("asks the server for views matching the text and names each scope from the model", async () => {
    const { model, store } = shop()
    const containers = view("container", "Online Store: containers", store)
    list.mockResolvedValue({ items: [containers], total: 1, page: 1, size: 10 })
    read.mockResolvedValue(model)
    const { searchViews } = await import("./search")
    const hits = await searchViews("acme", "store")
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ q: "store" }))
    expect(hits).toEqual([viewHit("acme", containers, "Online Store")])
  })

  it("does not read the model when no view has a scope", async () => {
    list.mockResolvedValue({
      items: [view("system_landscape", "Landscape")],
      total: 1,
      page: 1,
      size: 10,
    })
    const { searchViews } = await import("./search")
    const hits = await searchViews("acme", "land")
    expect(hits).toHaveLength(1)
    expect(read).not.toHaveBeenCalled()
  })
})
