import { describe, expect, it } from "vitest"

import type { ViewDetail } from "@/api/types"
import { type Box, framesOf } from "./frames"
import { componentView, containerView } from "./testViews"

/** The cards of a view as boxes, where the answer put them. */
function cardsOf(detail: ViewDetail): Box[] {
  return detail.elements.map((e) => ({
    id: e.element,
    x: e.x,
    y: e.y,
    width: detail.cardWidth,
    height: detail.cardHeight,
  }))
}

/** Whether `inner` lies wholly inside `outer`. */
function inside(inner: Box, outer: Box): boolean {
  return (
    inner.x > outer.x &&
    inner.y > outer.y &&
    inner.x + inner.width < outer.x + outer.width &&
    inner.y + inner.height < outer.y + outer.height
  )
}

describe("the frames of a view", () => {
  it("frames the containers of a container view in their software system", () => {
    const { detail, model, store, web, orders, ordersDb } = containerView()
    const frames = framesOf(cardsOf(detail), model)

    expect(frames).toHaveLength(1)
    const [frame] = frames
    expect(frame.id).toBe(`frame:${store.id}`)
    expect(frame.elementId).toBe(store.id)
    expect(frame.depth).toBe(0)
    expect([...frame.members].sort()).toEqual(
      [web.id, orders.id, ordersDb.id].sort()
    )
    // The cards stand at x 0, 300 and 600, y 0: grown by 28, and 36 more on top.
    expect(frame).toMatchObject({ x: -28, y: -64, width: 896, height: 220 })
  })

  it("nests a container's frame inside its software system's", () => {
    const c = componentView()
    const cards = cardsOf(c.detail)
    const frames = framesOf(cards, c.model)

    expect(frames).toHaveLength(2)
    const service = frames.find((f) => f.elementId === c.orders.id)!
    const store = frames.find((f) => f.elementId === c.store.id)!
    expect(service.depth).toBe(1)
    expect(store.depth).toBe(0)
    expect([...service.members].sort()).toEqual(
      [c.checkout.id, c.paymentClient.id].sort()
    )
    expect(store.members).toEqual(
      expect.arrayContaining([c.web.id, c.ordersDb.id])
    )
    expect(store.members).not.toContain(c.provider.id)
    expect(inside(service, store)).toBe(true)
    for (const id of [c.web.id, c.ordersDb.id]) {
      expect(
        inside(
          cards.find((b) => b.id === id)!,
          store
        )
      ).toBe(true)
    }
    expect(service).toMatchObject({ x: 272, y: 136, width: 596, height: 220 })
  })

  it("gives no frame to a card whose parent is itself a card", () => {
    const c = componentView()
    // Order Service on the view: its components' parent is a card.
    const cards: Box[] = [
      ...cardsOf(c.detail),
      { id: c.orders.id, x: 300, y: 700, width: 240, height: 128 },
    ]
    const frames = framesOf(cards, c.model)
    expect(frames.map((f) => f.elementId)).not.toContain(c.orders.id)
    expect(frames.map((f) => f.elementId)).toEqual([c.store.id])
  })

  it("has no frames without cards", () => {
    const { model } = containerView()
    expect(framesOf([], model)).toEqual([])
  })
})
