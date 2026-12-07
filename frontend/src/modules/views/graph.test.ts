import { describe, expect, it } from "vitest"

import type { ViewDetail } from "@/api/types"
import { element } from "../model/testModel"
import { buildGraph, HANDLE, sidesBetween } from "./graph"
import { containerView } from "./testViews"

describe("the graph of a view", () => {
  it("has a card node per element at the answer's place, all of one size", () => {
    const { detail, model, web, shopper, provider } = containerView()
    const { nodes } = buildGraph(detail, model)

    expect(nodes).toHaveLength(6)
    for (const placed of detail.elements) {
      const node = nodes.find((n) => n.id === placed.element)
      expect(node?.position).toEqual({ x: placed.x, y: placed.y })
      expect(node?.data.width).toBe(240)
      expect(node?.data.height).toBe(128)
    }
    const card = (id: string) => nodes.find((n) => n.id === id)!.data
    expect(card(web.id).tone).toBe("internal")
    expect(card(web.id).dashed).toBe(false)
    expect(card(shopper.id).tone).toBe("person")
    expect(card(shopper.id).dashed).toBe(true)
    expect(card(provider.id).tone).toBe("external")
    expect(card(provider.id).dashed).toBe(true)
  })

  it("draws what sits inside an external system dashed too", () => {
    const { detail, model, provider } = containerView()
    const gateway = element("container", "Gateway", { parent: provider.id })
    const withGateway = {
      ...model,
      elements: [...model.elements, gateway],
    }
    const view: ViewDetail = {
      ...detail,
      elements: [...detail.elements, { element: gateway.id, x: 0, y: 300 }],
    }
    const card = buildGraph(view, withGateway).nodes.find(
      (n) => n.id === gateway.id
    )!.data
    expect(card.tone).toBe("external")
    expect(card.dashed).toBe(true)
  })

  it("has an edge per line", () => {
    const { detail, model } = containerView()
    expect(buildGraph(detail, model).edges).toHaveLength(5)
  })

  it("labels a line for one relationship with its description", () => {
    const { detail, model, r1, r3 } = containerView()
    const { edges } = buildGraph(detail, model)

    const derived = edges.find((e) => e.data?.line.relationships[0] === r3.id)
    expect(derived?.data?.label).toBe("stores orders")
    expect(derived?.data?.single).toEqual(r3)

    const direct = edges.find((e) => e.id === r1.id)
    expect(direct?.data?.label).toBe("browses")
    expect(direct?.data?.single).toEqual(r1)
  })

  it("labels a line for several relationships with their number", () => {
    const { detail, model, orders, provider, r4, r7 } = containerView()
    const two: ViewDetail = {
      ...detail,
      lines: [
        {
          id: `derived:${orders.id}:${provider.id}`,
          source: orders.id,
          target: provider.id,
          relationships: [r4.id, r7.id],
          derived: true,
          sourceSide: null,
          targetSide: null,
        },
      ],
    }
    const [edge] = buildGraph(two, model).edges
    expect(edge.data?.label).toBe("2 relationships")
    expect(edge.data?.single).toBeNull()
    expect(edge.reconnectable).toBe(false)
    expect(edge.deletable).toBe(false)
  })

  it("lets a line for one relationship be reattached and deleted", () => {
    const { detail, model, r1, r3 } = containerView()
    const { edges } = buildGraph(detail, model)
    const direct = edges.find((e) => e.id === r1.id)!
    const derived = edges.find((e) => e.data?.line.relationships[0] === r3.id)!
    for (const edge of [direct, derived]) {
      expect(edge.reconnectable).toBe(true)
      expect(edge.deletable).toBe(true)
    }
  })

  it("attaches to the stored sides, else by where the cards are", () => {
    const { detail, model, r1, r2 } = containerView()
    const sided: ViewDetail = {
      ...detail,
      lines: detail.lines.map((l) =>
        l.id === r1.id ? { ...l, sourceSide: "bottom", targetSide: "left" } : l
      ),
    }
    const { edges } = buildGraph(sided, model)

    const stored = edges.find((e) => e.id === r1.id)
    expect(stored?.sourceHandle).toBe("b")
    expect(stored?.targetHandle).toBe("l")
    // Order Service stands right of Web App in this answer.
    const automatic = edges.find((e) => e.id === r2.id)
    expect(automatic?.sourceHandle).toBe(HANDLE.right)
    expect(automatic?.targetHandle).toBe(HANDLE.left)
    expect(HANDLE).toEqual({ top: "t", right: "r", bottom: "b", left: "l" })
  })
})

describe("the sides of a line", () => {
  const card = (x: number, y: number) => ({
    id: `${x},${y}`,
    x,
    y,
    width: 240,
    height: 128,
  })
  const from = card(500, 500)

  it("sides follow where the cards are", () => {
    expect(sidesBetween(from, card(520, 800))).toEqual({
      sourceSide: "bottom",
      targetSide: "top",
    })
    expect(sidesBetween(from, card(480, 200))).toEqual({
      sourceSide: "top",
      targetSide: "bottom",
    })
    expect(sidesBetween(from, card(900, 560))).toEqual({
      sourceSide: "right",
      targetSide: "left",
    })
    expect(sidesBetween(from, card(100, 440))).toEqual({
      sourceSide: "left",
      targetSide: "right",
    })
    // Exactly diagonal counts as vertical.
    expect(sidesBetween(from, card(800, 800))).toEqual({
      sourceSide: "bottom",
      targetSide: "top",
    })
    expect(sidesBetween(from, card(200, 200))).toEqual({
      sourceSide: "top",
      targetSide: "bottom",
    })
  })

  it("a stored side wins for its own end", () => {
    const { detail, model, shopper, web, r1 } = containerView()
    const below: ViewDetail = {
      ...detail,
      elements: detail.elements.map((p) =>
        p.element === shopper.id
          ? { ...p, x: 0, y: 0 }
          : p.element === web.id
            ? { ...p, x: 0, y: 400 }
            : { ...p, y: 1000 }
      ),
      lines: detail.lines.map((l) =>
        l.id === r1.id ? { ...l, sourceSide: "left" } : l
      ),
    }
    const edge = buildGraph(below, model).edges.find((e) => e.id === r1.id)
    expect(edge?.sourceHandle).toBe("l")
    expect(edge?.targetHandle).toBe("t")

    // The other way round: the target's side is stored, Web App stands right of Shopper.
    const beside: ViewDetail = {
      ...below,
      elements: below.elements.map((p) =>
        p.element === web.id ? { ...p, x: 600, y: 0 } : p
      ),
      lines: detail.lines.map((l) =>
        l.id === r1.id ? { ...l, targetSide: "top" } : l
      ),
    }
    const other = buildGraph(beside, model).edges.find((e) => e.id === r1.id)
    expect(other?.sourceHandle).toBe("r")
    expect(other?.targetHandle).toBe("t")
  })
})

describe("the view and the model out of step", () => {
  it("leaves out a card whose element is not in the model, and its lines", () => {
    const { detail, model, shopper, r1 } = containerView()
    const without = {
      ...model,
      elements: model.elements.filter((e) => e.id !== shopper.id),
    }
    let graph: ReturnType<typeof buildGraph> | undefined
    expect(() => (graph = buildGraph(detail, without))).not.toThrow()
    expect(graph!.nodes.map((n) => n.id)).not.toContain(shopper.id)
    expect(graph!.nodes).toHaveLength(5)
    expect(graph!.edges.map((e) => e.id)).not.toContain(r1.id)
    expect(graph!.edges).toHaveLength(4)
  })

  it("changes nothing for an element of the model that is not on the view", () => {
    const { detail, model } = containerView()
    const more = {
      ...model,
      elements: [...model.elements, element("software_system", "Audit Log")],
    }
    expect(buildGraph(detail, more)).toEqual(buildGraph(detail, model))
  })
})
