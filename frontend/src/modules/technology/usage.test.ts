import { describe, expect, it } from "vitest"

import type { Technology } from "@/api/types"
import {
  assignments,
  matrix,
  NO_MATRIX_FILTER,
  ownersOf,
  pairs,
  portfolio,
  radarEntries,
  relatedTo,
  SECTORS,
  systemsOf,
  type Owner,
} from "./usage"

function technology(name: string, more: Partial<Technology> = {}): Technology {
  return {
    id: name.toLowerCase(),
    workspace: "acme",
    name,
    description: null,
    category: null,
    lifecycle: "unknown",
    radar: "unclassified",
    icon: null,
    website: null,
    aliases: [],
    tags: [],
    notes: null,
    radarRationale: null,
    reviewDate: null,
    elements: 0,
    relationships: 0,
    createdAt: "",
    updatedAt: "",
    version: 1,
    ...more,
  }
}

const SHOP = { id: "shop", name: "Shop" }
const BANK = { id: "bank", name: "Bank" }
const element = (
  name: string,
  technologies: string[],
  systems = [SHOP],
  kind = "container"
): Owner => ({
  id: name.toLowerCase(),
  type: "element",
  kind,
  name,
  path: "Shop",
  systems,
  technologies,
})
const relationship = (
  name: string,
  technologies: string[],
  systems = [SHOP]
): Owner => ({
  id: name,
  type: "relationship",
  kind: "relationship",
  name,
  path: null,
  systems,
  technologies,
})

const owners: Owner[] = [
  element("Shop", [], [SHOP], "software_system"),
  element("API", ["kotlin", "quarkus"]),
  element("Orders", ["kotlin", "quarkus", "java"]),
  element("Audit", []),
  element("Customer", [], [], "person"),
  relationship("API → Orders", ["grpc", "kotlin"]),
  relationship("Orders → Bank", ["grpc"], [SHOP, BANK]),
]

describe("who has a technology", () => {
  it("is every element and relationship that names it, apart", () => {
    const { elements, relationships } = ownersOf(owners, "kotlin")
    expect(elements.map((o) => o.name)).toEqual(["API", "Orders"])
    expect(relationships.map((o) => o.name)).toEqual(["API → Orders"])
  })

  it("counts a relationship between two systems in both, and each system once", () => {
    expect(systemsOf(owners, "grpc")).toEqual([
      { system: BANK, elements: 0, relationships: 1 },
      { system: SHOP, elements: 0, relationships: 2 },
    ])
    expect(systemsOf(owners, "java")).toEqual([
      { system: SHOP, elements: 1, relationships: 0 },
    ])
  })
})

describe("technologies assigned side by side", () => {
  it("are counted per owner that has both", () => {
    expect(relatedTo(owners, "kotlin")).toEqual([
      { id: "quarkus", shared: 2 },
      { id: "grpc", shared: 1 },
      { id: "java", shared: 1 },
    ])
    expect(relatedTo(owners, "none")).toEqual([])
  })

  it("make pairs, the most shared first, each pair once", () => {
    const found = pairs(owners)
    expect(found[0]).toEqual({ a: "kotlin", b: "quarkus", shared: 2 })
    expect(found).toHaveLength(4)
    expect(
      found.filter((p) => p.a === "grpc" && p.b === "kotlin")
    ).toHaveLength(1)
  })
})

describe("the figures of the overview", () => {
  it("come from the catalogue's own counts and say nothing about worth", () => {
    const p = portfolio([
      technology("Kotlin", {
        elements: 2,
        relationships: 1,
        category: "language",
        radar: "adopt",
      }),
      technology("JDBC", {
        relationships: 2,
        lifecycle: "deprecated",
        radar: "hold",
      }),
      technology("COBOL", { elements: 1, lifecycle: "retired" }),
      technology("Redis", { lifecycle: "planned", category: "data_storage" }),
    ])
    expect(p.total).toBe(4)
    expect(p.inUse).toBe(3)
    expect(p.unused.map((t) => t.name)).toEqual(["Redis"])
    expect(p.unclassified.map((t) => t.name)).toEqual(["COBOL", "Redis"])
    expect(p.ending.map((t) => t.name)).toEqual(["JDBC", "COBOL"])
    expect([p.elementAssignments, p.relationshipAssignments]).toEqual([3, 3])
    expect(p.categories.map((c) => [c.label, c.count])).toEqual([
      ["Language", 1],
      ["Data / storage", 1],
      ["No category", 2],
    ])
    expect(p.mostUsed.map((t) => t.name)).toEqual(["Kotlin", "JDBC", "COBOL"])
  })
})

describe("the radar", () => {
  const catalogue = [
    technology("Kotlin", { category: "language", radar: "adopt" }),
    technology("Quarkus", { category: "framework_library", radar: "trial" }),
    technology("PostgreSQL", { category: "data_storage", radar: "adopt" }),
    technology("Docker", { category: "platform_runtime", radar: "assess" }),
    technology("Make", { category: "tool", radar: "hold" }),
    technology("gRPC", { category: "protocol_integration", radar: "trial" }),
    technology("Excel", { category: "other", radar: "hold" }),
    technology("Mystery", { radar: "hold" }),
    technology("LLM API", { category: "tool" }),
  ]
  const entries = radarEntries(catalogue)
  const entry = (name: string) =>
    entries.find((e) => e.technology.name === name)!

  it("leaves out what has no recommendation", () => {
    expect(entries).toHaveLength(8)
    expect(entries.some((e) => e.technology.name === "LLM API")).toBe(false)
  })

  it("gives each recommendation its ring, Adopt innermost", () => {
    expect(
      ["Kotlin", "Quarkus", "Docker", "Make"].map((name) => entry(name).ring)
    ).toEqual([0, 1, 2, 3])
  })

  it("puts each category in its sector, Other and none with integration", () => {
    const sector = (name: string) => SECTORS[entry(name).sector].id
    expect(sector("Kotlin")).toBe("languages")
    expect(sector("Quarkus")).toBe("languages")
    expect(sector("PostgreSQL")).toBe("data")
    expect(sector("Docker")).toBe("platforms")
    expect(sector("Make")).toBe("platforms")
    expect(sector("gRPC")).toBe("integration")
    expect(sector("Excel")).toBe("integration")
    expect(sector("Mystery")).toBe("integration")
  })

  it("is the same whatever the order given", () => {
    expect(radarEntries([...catalogue].reverse())).toEqual(entries)
  })
})

describe("the usage matrix", () => {
  const catalogue = [
    technology("Kotlin", { category: "language" }),
    technology("Quarkus", { category: "framework_library" }),
    technology("Java", { category: "language" }),
    technology("gRPC", { category: "protocol_integration" }),
    technology("Redis"),
  ]

  it("has every element as a row, also one without technologies, and the assigned technologies as columns", () => {
    const m = matrix(owners, catalogue, NO_MATRIX_FILTER)
    expect(m.rows.map((o) => o.name)).toEqual([
      "Shop",
      "API",
      "Orders",
      "Audit",
      "Customer",
    ])
    // Most assigned among the rows first; what no row has is no column.
    expect(m.columns.map((t) => t.name)).toEqual(["Kotlin", "Quarkus", "Java"])
    expect(m.columns.map((t) => m.columnTotal(t.id))).toEqual([2, 2, 1])
    expect(m.rows.map(m.rowTotal)).toEqual([0, 2, 3, 0, 0])
    expect(m.total).toBe(5)
    expect(
      m.groups.map((g) => [g.system?.name ?? null, g.rows.length])
    ).toEqual([
      ["Shop", 4],
      [null, 1],
    ])
  })

  it("narrows rows by system, kind and search, and columns by choice and category", () => {
    const of = (change: object) =>
      matrix(owners, catalogue, { ...NO_MATRIX_FILTER, ...change })
    expect(of({ kind: "person" }).rows.map((o) => o.name)).toEqual(["Customer"])
    expect(of({ system: "shop" }).rows).toHaveLength(4)
    expect(of({ query: "java" }).rows.map((o) => o.name)).toEqual(["Orders"])
    expect(of({ query: "aud" }).rows.map((o) => o.name)).toEqual(["Audit"])
    const chosen = of({ columns: ["java", "redis"] })
    expect(chosen.columns.map((t) => t.name)).toEqual(["Java", "Redis"])
    expect(chosen.total).toBe(1)
    expect(of({ category: "language" }).columns.map((t) => t.name)).toEqual([
      "Kotlin",
      "Java",
    ])
  })

  it("shows relationships as rows of their own, and one between two systems under both without counting it twice", () => {
    const m = matrix(owners, catalogue, {
      ...NO_MATRIX_FILTER,
      type: "relationship",
    })
    expect(m.rows.map((o) => o.name)).toEqual(["API → Orders", "Orders → Bank"])
    expect(m.columns.map((t) => t.name)).toEqual(["gRPC", "Kotlin"])
    expect(m.groups.map((g) => [g.system?.name, g.rows.length])).toEqual([
      ["Bank", 1],
      ["Shop", 2],
    ])
    expect(m.shared).toBe(1)
    expect(m.total).toBe(3)
    expect(
      assignments(m.rows, m.columns).map((a) => [
        a.owner.name,
        a.technology.name,
        a.position,
      ])
    ).toEqual([
      ["API → Orders", "gRPC", 1],
      ["API → Orders", "Kotlin", 2],
      ["Orders → Bank", "gRPC", 1],
    ])
  })
})
