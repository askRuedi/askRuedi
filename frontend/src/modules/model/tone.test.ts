import { describe, expect, it } from "vitest"

import type { Model } from "@/api/types"
import { element } from "./testModel"
import { TONE, toneOf } from "./tone"

/** Part of the shop the Views tests use; Model's tests do not import from Views. */
function shop() {
  const shopper = element("person", "Shopper", { external: true })
  const support = element("person", "Support Agent")
  const store = element("software_system", "Online Store")
  const web = element("container", "Web App", { parent: store.id })
  const orders = element("container", "Order Service", { parent: store.id })
  const checkout = element("component", "Checkout Controller", {
    parent: orders.id,
  })
  const provider = element("software_system", "Payment Provider", {
    external: true,
  })
  const model: Model = {
    elements: [shopper, support, store, web, orders, checkout, provider],
    relationships: [],
    groups: [],
    deploymentEnvironments: [],
  }
  return { model, shopper, support, store, web, checkout, provider }
}

describe("the tone of an element", () => {
  const s = shop()

  it("is person for a person, even an external one", () => {
    expect(toneOf(s.model, s.shopper)).toBe("person")
    expect(toneOf(s.model, s.support)).toBe("person")
  })

  it("is external or internal for a software system, by its flag", () => {
    expect(toneOf(s.model, s.provider)).toBe("external")
    expect(toneOf(s.model, s.store)).toBe("internal")
  })

  it("is its software system's for a container", () => {
    expect(toneOf(s.model, s.web)).toBe("internal")
    const gateway = element("container", "Gateway", { parent: s.provider.id })
    const model: Model = {
      ...s.model,
      elements: [...s.model.elements, gateway],
    }
    expect(toneOf(model, gateway)).toBe("external")
  })

  it("is its software system's for a component", () => {
    expect(toneOf(s.model, s.checkout)).toBe("internal")
    const gateway = element("container", "Gateway", { parent: s.provider.id })
    const handler = element("component", "Handler", { parent: gateway.id })
    const model: Model = {
      ...s.model,
      elements: [...s.model.elements, gateway, handler],
    }
    expect(toneOf(model, handler)).toBe("external")
  })

  it("is neutral for every deployment kind", () => {
    const node = element("deployment_node", "AWS")
    const infra = element("infrastructure_node", "Load balancer")
    expect(toneOf(s.model, node)).toBe("neutral")
    expect(toneOf(s.model, infra)).toBe("neutral")
  })

  it("has class names built from its own token", () => {
    expect(TONE.internal.text).toContain("internal")
    expect(TONE.external.stripe).toContain("external")
    expect(TONE.person.border).toContain("person")
  })
})
