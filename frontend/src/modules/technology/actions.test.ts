import { describe, expect, it } from "vitest"

import { ApiError } from "@/api/client"
import { toggled } from "./catalogue"
import { mergeOf, taken } from "./MergeDialog"
import { addressWith } from "./panes"
import { bodyOf, valuesOf } from "./TechnologyForm"
import { madeMeanwhile, whyNotCreated } from "./TechnologyPicker"
import { technology } from "./testData"

// What the forms and pages of the module do on a click or a save, apart from showing it.

describe("what the technology form sends", () => {
  it("is the technology it was filled from, when nothing was typed", () => {
    const kafka = technology("Kafka", {
      description: "Events",
      category: "protocol_integration",
      lifecycle: "deprecated",
      radar: "hold",
      icon: "radio",
      website: "https://kafka.apache.org",
      aliases: ["Apache Kafka", "kafka-streams"],
      tags: ["messaging"],
      notes: "n",
      radarRationale: "r",
      reviewDate: "2027-06-30",
    })
    expect(bodyOf(valuesOf(kafka))).toEqual({
      name: "Kafka",
      description: "Events",
      category: "protocol_integration",
      lifecycle: "deprecated",
      radar: "hold",
      radarRationale: "r",
      reviewDate: "2027-06-30",
      website: "https://kafka.apache.org",
      icon: "radio",
      aliases: ["Apache Kafka", "kafka-streams"],
      tags: ["messaging"],
      notes: "n",
    })
  })

  it("has no value where a text is empty, and the defaults for a new one", () => {
    expect(bodyOf(valuesOf())).toEqual({
      name: "",
      description: null,
      category: null,
      lifecycle: "unknown",
      radar: "unclassified",
      radarRationale: null,
      reviewDate: null,
      website: null,
      icon: null,
      aliases: [],
      tags: [],
      notes: null,
    })
  })

  it("takes aliases and tags as the parts between commas, and a website without spaces around it", () => {
    const body = bodyOf({
      ...valuesOf(technology("Kotlin")),
      aliases: " kt , , Kotlin/JVM,",
      tags: "jvm,language",
      website: "  https://kotlinlang.org ",
    })
    expect(body.aliases).toEqual(["kt", "Kotlin/JVM"])
    expect(body.tags).toEqual(["jvm", "language"])
    expect(body.website).toBe("https://kotlinlang.org")
  })
})

describe("the address after a pick", () => {
  const at = (search: string, change: Record<string, string>) =>
    addressWith(new URLSearchParams(search), change)

  it("names the pick and nothing else of the selection", () => {
    expect(at("", { technology: "kotlin" })).toBe("?technology=kotlin")
    expect(at("technology=java&tab=usage", { technology: "kotlin" })).toBe(
      "?technology=kotlin"
    )
    expect(at("new=technology", {})).toBe("?page=catalogue")
  })

  it("stays on the page and under the filter the address names", () => {
    expect(at("page=radar&technology=java", {})).toBe("?page=radar")
    expect(at("usage=unused&radar=hold", { technology: "redis" })).toBe(
      "?technology=redis&radar=hold&usage=unused"
    )
    expect(at("category=language&lifecycle=active", {})).toBe(
      "?category=language&lifecycle=active"
    )
  })
})

describe("ticking", () => {
  it("adds what was not ticked at the end, and takes out what was", () => {
    expect(toggled(["a", "b"], "c")).toEqual(["a", "b", "c"])
    expect(toggled(["a", "b", "c"], "b")).toEqual(["a", "c"])
    expect(toggled([], "a")).toEqual(["a"])
  })
})

describe("a merge as it is sent", () => {
  const target = technology("PostgreSQL", { version: 4 })

  it("carries the sources, the target's version and no fields when the target keeps its own", () => {
    expect(mergeOf(target, ["postgres", "pg16"], {}, false)).toEqual({
      target: "postgresql",
      sources: ["postgres", "pg16"],
      version: 4,
      aliases: false,
      fields: undefined,
    })
  })

  it("carries the chosen values as fields, and whether names become aliases", () => {
    expect(
      mergeOf(target, ["postgres"], { radar: "trial" }, true)
    ).toMatchObject({ aliases: true, fields: { radar: "trial" } })
  })

  it("keeps one choice per field, and lets a field go back to the target's value", () => {
    const one = taken({}, "radar", "trial")
    expect(one).toEqual({ radar: "trial" })
    const two = taken(one, "category", "data_storage")
    expect(two).toEqual({ radar: "trial", category: "data_storage" })
    expect(taken(two, "radar", "hold")).toEqual({
      radar: "hold",
      category: "data_storage",
    })
    expect(taken(two, "radar", "")).toEqual({ category: "data_storage" })
    // The choices before are left as they were.
    expect(one).toEqual({ radar: "trial" })
  })
})

describe("a technology the picker could not create", () => {
  const refused = (
    code: string,
    errors?: { field: string; message: string }[]
  ) =>
    new ApiError({
      status: 409,
      code,
      title: "Refused",
      detail: "This workspace already has a technology named 'Kotlin'.",
      errors,
    } as ConstructorParameters<typeof ApiError>[0])
  const catalogue = async () => [technology("Java"), technology("Kotlin")]

  it("is taken from the catalogue when someone made it in the meantime, whatever its case", async () => {
    const theirs = await madeMeanwhile(
      refused("name_taken"),
      " kotlin ",
      catalogue
    )
    expect(theirs?.id).toBe("kotlin")
  })

  it("is not looked for after any other refusal, and may not be there after all", async () => {
    let asked = false
    const watched = async () => {
      asked = true
      return catalogue()
    }
    expect(
      await madeMeanwhile(refused("validation_failed"), "Kotlin", watched)
    ).toBeUndefined()
    expect(
      await madeMeanwhile(new Error("offline"), "Kotlin", watched)
    ).toBeUndefined()
    expect(asked).toBe(false)
    expect(
      await madeMeanwhile(refused("name_taken"), "Rust", catalogue)
    ).toBeUndefined()
  })

  it("is explained by the field's own sentence, else by the API's, else in general", () => {
    const named = refused("validation_failed", [
      { field: "name", message: "cannot contain a comma" },
    ])
    expect(whyNotCreated(named)).toContain("comma")
    expect(whyNotCreated(refused("name_taken"))).toBe(
      "This workspace already has a technology named 'Kotlin'."
    )
    expect(whyNotCreated(new Error("offline"))).toBe(
      "The technology could not be created."
    )
  })
})
