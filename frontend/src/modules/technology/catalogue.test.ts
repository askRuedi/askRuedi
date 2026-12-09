import { describe, expect, it } from "vitest"

import type { Technology } from "@/api/types"
import {
  called,
  matching,
  namesOf,
  shortList,
  technologiesOf,
} from "./catalogue"
import { catalogueRows, type Filter } from "./panes"
import { moved } from "./TechnologyPicker"

let counter = 0
function technology(name: string, more: Partial<Technology> = {}): Technology {
  counter += 1
  return {
    id: `t${counter}`,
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

describe("what a diagram shows of a list of technologies", () => {
  const names = ["Kotlin", "Quarkus", "Java", "Docker", "Helm"]

  it("is the first ones in order, and how many more there are", () => {
    expect(shortList(names, 3)).toEqual({
      text: "Kotlin, Quarkus, Java +2",
      more: 2,
      full: "Kotlin, Quarkus, Java, Docker, Helm",
    })
    expect(shortList(names.slice(0, 3), 3).text).toBe("Kotlin, Quarkus, Java")
    expect(shortList(["gRPC", "HTTP/2", "TLS"], 2).text).toBe("gRPC, HTTP/2 +1")
  })

  it("is nothing without technologies", () => {
    expect(shortList([], 3)).toEqual({ text: "", more: 0, full: "" })
  })
})

describe("the names the API sends beside the ids", () => {
  it("split back into one name per id", () => {
    expect(namesOf({ technology: "PostgreSQL 16, JSON/HTTPS" })).toEqual([
      "PostgreSQL 16",
      "JSON/HTTPS",
    ])
    expect(namesOf({ technology: null })).toEqual([])
  })

  it("give a table its filter: every technology once, by name", () => {
    expect(
      technologiesOf([
        { technologies: ["q", "k"], technology: "Quarkus, Kotlin" },
        { technologies: ["k"], technology: "Kotlin" },
        { technologies: [], technology: null },
      ])
    ).toEqual([
      { id: "k", name: "Kotlin" },
      { id: "q", name: "Quarkus" },
    ])
  })
})

describe("finding technologies", () => {
  const kotlin = technology("Kotlin", { aliases: ["JVM language", "KT"] })
  const java = technology("Java", { aliases: ["JVM language"] })
  const all = [kotlin, java, technology("PostgreSQL 16")]

  it("goes by name and alias, without regard to case", () => {
    expect(matching(all, "KOT")).toEqual([kotlin])
    expect(matching(all, "jvm")).toEqual([kotlin, java])
    expect(matching(all, "rust")).toEqual([])
  })

  it("tells an exact name or alias, so that nothing is created twice", () => {
    expect(called(all, " kotlin ")).toEqual([kotlin])
    expect(called(all, "kt")).toEqual([kotlin])
    expect(called(all, "Postgre")).toEqual([])
    // An alias two share is ambiguous: both come back.
    expect(called(all, "JVM Language")).toEqual([kotlin, java])
  })
})

describe("the rows of the catalogue", () => {
  const kotlin = technology("Kotlin", {
    category: "language",
    lifecycle: "active",
    radar: "adopt",
    elements: 3,
  })
  const jdbc = technology("JDBC", {
    category: "protocol_integration",
    lifecycle: "deprecated",
    radar: "hold",
    relationships: 1,
  })
  const rust = technology("Rust", { category: "language", aliases: ["rs"] })
  const all = [kotlin, jdbc, rust]
  const none: Filter = {
    query: "",
    category: "",
    lifecycle: "",
    radar: "",
    usage: "",
  }
  const names = (rows: Technology[]) => rows.map((t) => t.name)

  it("are all of them without a filter, unused ones included", () => {
    expect(names(catalogueRows(all, none, null))).toEqual([
      "Kotlin",
      "JDBC",
      "Rust",
    ])
  })

  it("are narrowed by search, category, lifecycle, radar and usage, together", () => {
    const rows = (filter: Partial<Filter>) =>
      names(catalogueRows(all, { ...none, ...filter }, null))
    expect(rows({ query: "rs" })).toEqual(["Rust"])
    expect(rows({ category: "language" })).toEqual(["Kotlin", "Rust"])
    expect(rows({ lifecycle: "deprecated" })).toEqual(["JDBC"])
    expect(rows({ radar: "adopt" })).toEqual(["Kotlin"])
    expect(rows({ usage: "unused" })).toEqual(["Rust"])
    expect(rows({ usage: "used" })).toEqual(["Kotlin", "JDBC"])
    expect(rows({ category: "language", usage: "used" })).toEqual(["Kotlin"])
  })

  it("are ordered by a column, either way", () => {
    const by = (key: "name" | "uses" | "lifecycle", descending: boolean) =>
      names(catalogueRows(all, none, { key, descending }))
    expect(by("name", false)).toEqual(["JDBC", "Kotlin", "Rust"])
    expect(by("uses", true)[0]).toBe("Kotlin")
    expect(by("lifecycle", false)).toEqual(["Rust", "Kotlin", "JDBC"])
  })
})

describe("moving an entry of an ordered list", () => {
  it("puts it where it is asked and keeps the others in order", () => {
    expect(moved(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"])
    expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"])
  })

  it("leaves the list alone at its ends", () => {
    const list = ["a", "b"]
    expect(moved(list, 0, -1)).toBe(list)
    expect(moved(list, 1, 2)).toBe(list)
  })
})
