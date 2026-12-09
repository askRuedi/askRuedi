import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

import type { Model } from "@/api/types"
import {
  c4TypeName,
  PALETTE,
  PALETTE_ROWS,
  paletteRowOf,
  tintOf,
} from "./c4Colour"
import { element, group } from "./testModel"

/** One element of each of the eight kinds, and two deployment elements. */
function shop() {
  const support = element("person", "Support Agent")
  const shopper = element("person", "Shopper", { external: true })
  const store = element("software_system", "Online Store")
  const web = element("container", "Web App", { parent: store.id })
  const checkout = element("component", "Checkout Controller", {
    parent: web.id,
  })
  const provider = element("software_system", "Payment Provider", {
    external: true,
  })
  const gateway = element("container", "Gateway", { parent: provider.id })
  const vault = element("component", "Card Vault", { parent: gateway.id })
  const node = element("deployment_node", "AWS")
  const balancer = element("infrastructure_node", "Load balancer", {
    parent: node.id,
  })
  const model: Model = {
    elements: [
      support,
      shopper,
      store,
      web,
      checkout,
      provider,
      gateway,
      vault,
      node,
      balancer,
    ],
    relationships: [],
    groups: [],
    deploymentEnvironments: [],
  }
  return {
    model,
    support,
    shopper,
    store,
    web,
    checkout,
    provider,
    gateway,
    vault,
    node,
    balancer,
  }
}

describe("the palette row of an element", () => {
  const s = shop()
  const row = (e: (typeof s)["store"]) => paletteRowOf(s.model, e)

  it("follows from the C4 type and whether the element is external: eight rows", () => {
    expect(row(s.support)).toBe("person")
    expect(row(s.store)).toBe("softwareSystem")
    expect(row(s.web)).toBe("container")
    expect(row(s.checkout)).toBe("component")
    expect(row(s.shopper)).toBe("externalPerson")
    expect(row(s.provider)).toBe("externalSoftwareSystem")
    expect(row(s.gateway)).toBe("externalContainer")
    expect(row(s.vault)).toBe("externalComponent")
  })

  it("makes a container or component external when its software system is", () => {
    // Neither has an external flag of its own.
    expect(s.gateway.external).toBeNull()
    expect(s.vault.external).toBeNull()
    expect(row(s.gateway)).toBe("externalContainer")
    expect(row(s.vault)).toBe("externalComponent")
  })

  it("is none for a deployment element", () => {
    expect(row(s.node)).toBeNull()
    expect(row(s.balancer)).toBeNull()
  })
})

describe("the palette", () => {
  it("has the eight rows in the legend's order, with C4's names", () => {
    expect(PALETTE_ROWS.map((r) => PALETTE[r].label)).toEqual([
      "Person",
      "Software System",
      "Container",
      "Component",
      "External Person",
      "External Software System",
      "External Container",
      "External Component",
    ])
  })

  it("draws each row with its own fill and border token, and white or black text", () => {
    const tokens: Record<string, string> = {
      person: "person",
      softwareSystem: "system",
      container: "container",
      component: "component",
      externalPerson: "external-person",
      externalSoftwareSystem: "external-system",
      externalContainer: "external-container",
      externalComponent: "external-component",
    }
    for (const r of PALETTE_ROWS) {
      const { fill, border, className } = PALETTE[r]
      expect(fill).toBe(`var(--c4-${tokens[r]})`)
      expect(border).toBe(`var(--c4-${tokens[r]}-border)`)
      expect(className).toContain(`bg-(--c4-${tokens[r]})`)
      expect(className).toContain(`border-(--c4-${tokens[r]}-border)`)
      // An internal row takes its text colour from a token, so that white and black can
      // turn it; an external row's is fixed.
      expect(className).toContain(
        {
          component: "text-(color:--c4-component-text)",
          externalComponent: "text-black",
        }[r as string] ??
          (PALETTE[r].external ? "text-white" : "text-(color:--c4-text)")
      )
    }
  })

  it("knows which rows are external and the C4 type of each", () => {
    expect(PALETTE_ROWS.filter((r) => PALETTE[r].external)).toEqual([
      "externalPerson",
      "externalSoftwareSystem",
      "externalContainer",
      "externalComponent",
    ])
    expect(PALETTE_ROWS.map((r) => PALETTE[r].type)).toEqual([
      "Person",
      "Software System",
      "Container",
      "Component",
      "Person",
      "Software System",
      "Container",
      "Component",
    ])
  })

  it("names the four C4 types with C4's names, and no deployment kind", () => {
    expect(c4TypeName("person")).toBe("Person")
    expect(c4TypeName("software_system")).toBe("Software System")
    expect(c4TypeName("container")).toBe("Container")
    expect(c4TypeName("component")).toBe("Component")
    expect(c4TypeName("deployment_node")).toBeUndefined()
  })
})

describe("the palette's tokens in index.css", () => {
  const css = readFileSync(
    resolve(import.meta.dirname, "../../index.css"),
    "utf8"
  )
  /** The value a token is given, the first time it is set. */
  const token = (name: string) =>
    css.match(new RegExp(`\\s--${name}:\\s*([^;]+);`))?.[1].trim()

  it("has one base colour, the Software System blue, and the other blues as functions of it", () => {
    expect(token("c4-base")).toBe("#1168BD")
    expect(token("c4-system")).toBe("var(--c4-base)")
    const fn = (s: string, l: string) =>
      `hsl(from var(--c4-base) h calc(s ${s}) calc(l ${l}))`
    expect(token("c4-person")).toBe(fn("+ 4.29", "- 14.71"))
    expect(token("c4-person-border")).toBe(fn("+ 4.64", "- 17.25"))
    expect(token("c4-system-border")).toBe(fn("- 31.11", "+ 9.02"))
    expect(token("c4-container")).toBe(fn("- 20.02", "+ 14.51"))
    expect(token("c4-container-border")).toBe(fn("- 31.11", "+ 9.02"))
    expect(token("c4-component")).toBe(fn("- 5.39", "+ 32.75"))
    expect(token("c4-component-border")).toBe(fn("- 28.32", "+ 25.49"))
  })

  it("has the external greys, the boundary and the line as C4-PlantUML's values", () => {
    expect(token("c4-external-person")).toBe("#686868")
    expect(token("c4-external-person-border")).toBe("#8A8A8A")
    expect(token("c4-external-system")).toBe("#999999")
    expect(token("c4-external-system-border")).toBe("#8A8A8A")
    expect(token("c4-external-container")).toBe("#B3B3B3")
    expect(token("c4-external-container-border")).toBe("#A6A6A6")
    expect(token("c4-external-component")).toBe("#CCCCCC")
    expect(token("c4-external-component-border")).toBe("#BFBFBF")
    expect(token("c4-boundary")).toBe("#444444")
    expect(token("c4-line")).toBe("#666666")
  })

  /** Every `--c4-*` token set in a block of the stylesheet, with its value. */
  const c4Tokens = (block: string) =>
    [...block.matchAll(/--(c4-[a-z-]+):\s*([^;]+);/g)].map((m) => ({
      name: m[1],
      value: m[2].trim(),
    }))

  it("redefines only the boundary and the line in dark mode", () => {
    const dark = css.match(/\.dark\s*\{([^}]*)\}/)![1]
    expect(c4Tokens(dark).map((t) => t.name)).toEqual([
      "c4-boundary",
      "c4-line",
    ])
  })

  /** The bases a group's colour sets, as the `.c4-tint-*` classes write them. */
  const GROUP_BASES = [
    "var(--primary)",
    "#0F766E",
    "#1168BD",
    "#6D28D9",
    "#BE185D",
    "#B91C1C",
    "#B45309",
    "#8A6E00",
    "#FFFFFF",
    "#000000",
  ]

  it("gives every --c4- token a base, a function of it, or a grey", () => {
    const tokens = c4Tokens(css)
    expect(tokens.length).toBeGreaterThan(20)
    const grey = (value: string) => {
      const hex = value.match(/^#([0-9a-f]{6})$/i)?.[1]
      if (hex) {
        const [r, g, b] = [0, 2, 4].map((i) => hex.slice(i, i + 2))
        return r === g && g === b
      }
      // An OKLCH colour without chroma, as the dark mode's neutral.
      return /^oklch\(\s*[\d.]+%?\s+0\s+0\s*\)$/.test(value)
    }
    for (const { name, value } of tokens) {
      const ok =
        (name === "c4-base" && GROUP_BASES.includes(value)) ||
        value === "var(--c4-base)" ||
        value.startsWith("hsl(from var(--c4-base) h calc(s ") ||
        grey(value)
      expect(ok, `--${name}: ${value}`).toBe(true)
    }
    expect(
      tokens.filter((t) => t.value.startsWith("hsl(from var(--c4-base)"))
    ).toHaveLength(7)
  })

  it("writes no colour but the bases: the default blue and one per group colour", () => {
    const coloured = css.match(/#[0-9a-f]{6}\b/gi)!.filter((hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return r !== g || g !== b
    })
    // The default base at the root first, then the group colours in the picker's order.
    expect(coloured).toEqual(["#1168BD", ...GROUP_BASES.slice(1, 8)])
    expect(
      [...css.matchAll(/\.c4-tint-[a-z]+\s*\{\s*--c4-base:\s*([^;]+);/g)].map(
        (m) => m[1]
      )
    ).toEqual(GROUP_BASES)
  })
})

describe("a group's colour", () => {
  const { model, support, shopper, store, web, checkout, gateway, node } =
    shop()
  const sales = { ...group("Sales"), colour: "green" as const }
  const backend = { ...group("Backend", store), colour: "violet" as const }
  const plain = group("Plain", web)
  const coloured: Model = {
    ...model,
    groups: [sales, backend, plain],
    elements: model.elements.map((e) =>
      e === support || e === shopper || e === store
        ? { ...e, group: sales.id }
        : e === gateway
          ? { ...e, group: backend.id }
          : e === checkout
            ? { ...e, group: plain.id }
            : e
    ),
  }
  const of = (e: { id: string }) =>
    tintOf(
      coloured,
      coloured.elements.find((x) => x.id === e.id)!
    )

  it("colours the members of a group, and what is inside them", () => {
    expect(of(support)).toBe("c4-tint c4-tint-green")
    expect(of(store)).toBe("c4-tint c4-tint-green")
    expect(of(web)).toBe("c4-tint c4-tint-green")
    // A group without a colour leaves the colour of the group further out.
    expect(of(checkout)).toBe("c4-tint c4-tint-green")
  })

  it("lets the nearest coloured group win", () => {
    const inner: Model = {
      ...coloured,
      elements: coloured.elements.map((e) =>
        e.id === web.id ? { ...e, group: backend.id } : e
      ),
    }
    const find = (id: string) => inner.elements.find((e) => e.id === id)!
    expect(tintOf(inner, find(web.id))).toBe("c4-tint c4-tint-violet")
    expect(tintOf(inner, find(checkout.id))).toBe("c4-tint c4-tint-violet")
    expect(tintOf(inner, find(store.id))).toBe("c4-tint c4-tint-green")
  })

  it("leaves external and deployment elements, and the ungrouped, as they are", () => {
    expect(of(shopper)).toBeUndefined()
    expect(of(gateway)).toBeUndefined()
    expect(of(node)).toBeUndefined()
    expect(tintOf(model, store)).toBeUndefined()
  })
})
