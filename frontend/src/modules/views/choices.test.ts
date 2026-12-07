import { describe, expect, it } from "vitest"

import type { ViewDetail } from "@/api/types"
import { addableElements, movesOf, samePlaces } from "./choices"
import { containerView, shop, view } from "./testViews"

describe("what may be added to a view", () => {
  it("offers on the container view what fits its kind and sits beside no card", () => {
    const s = containerView()
    const names = addableElements(s.detail, s.model).map((e) => e.name)

    expect(names).toContain("Support Agent")
    expect(names).toContain("Mail Service")
    // The scope is the frame; a component is not shown on a container view.
    expect(names).not.toContain("Online Store")
    expect(names).not.toContain("Checkout Controller")
    // Back Office is a card, so what is inside it may not join it.
    expect(names).not.toContain("Admin UI")
    for (const placed of s.detail.elements) {
      expect(addableElements(s.detail, s.model).map((e) => e.id)).not.toContain(
        placed.element
      )
    }
  })

  it("lists them in the order of the tree", () => {
    const s = containerView()
    expect(addableElements(s.detail, s.model).map((e) => e.name)).toEqual([
      "Support Agent",
      "Mail Service",
    ])
  })

  it("offers a system taken off the landscape, but none of its containers", () => {
    const s = shop()
    const others = [s.shopper, s.support, s.backOffice, s.provider, s.mail]
    const landscape: ViewDetail = {
      ...view("system_landscape", "Landscape"),
      cardWidth: 240,
      cardHeight: 128,
      elements: others.map((e, i) => ({ element: e.id, x: i * 300, y: 0 })),
      lines: [],
      pending: { add: [], remove: [], conflicts: [] },
    }
    const names = addableElements(landscape, s.model).map((e) => e.name)

    expect(names).toEqual(["Online Store"])
  })
})

describe("what a drag changed", () => {
  it("returns only the cards that moved, rounded", () => {
    const before = new Map([
      ["a", { x: 0, y: 0 }],
      ["b", { x: 300, y: 0 }],
      ["c", { x: 600, y: 0 }],
    ])
    const moves = movesOf(before, [
      { id: "a", x: 0.4, y: -0.3 },
      { id: "b", x: 340.6, y: 12.2 },
      { id: "c", x: 600, y: 0 },
    ])

    expect(moves).toEqual([{ element: "b", x: 341, y: 12 }])
  })
})

describe("whether a view shows an answer's places", () => {
  it("does when every card is where the answer has it", () => {
    const { detail } = containerView()
    expect(samePlaces(detail, structuredClone(detail))).toBe(true)
  })

  it("does not when a card is elsewhere, or the cards differ", () => {
    const { detail } = containerView()
    const [first, ...rest] = detail.elements
    const moved = {
      ...detail,
      elements: [{ ...first, x: first.x + 40 }, ...rest],
    }
    expect(samePlaces(detail, moved)).toBe(false)
    expect(samePlaces(detail, { ...detail, elements: rest })).toBe(false)
  })
})
