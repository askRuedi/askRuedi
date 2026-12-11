// @vitest-environment jsdom
import { describe, expect, it } from "vitest"

import type { TechnologyMerge } from "@/api/types"
import { technologyModule } from "./index"
import { MergeDialog, MergeImpact } from "./MergeDialog"
import { TechnologyDetails, TechnologyList, TechnologyMain } from "./panes"
import { TechnologyForm } from "./TechnologyForm"
import { TechnologyPicker } from "./TechnologyPicker"
import { SidebarProvider } from "@/components/ui/sidebar"
import { htmlAfterClick, optionsOf } from "@/test/dom"
import { inPage, page, shop, technology } from "./testData"

const nothing = () => {}
const main = (at = "?page=catalogue", data?: ReturnType<typeof shop> | null) =>
  page(<TechnologyMain workspace="acme" />, { at, data })
const empty = { owners: [], technologies: [] }

describe("the pages of the module", () => {
  it("are four, in order, and the address says which one is shown", () => {
    const nav = (at: string) =>
      page(
        <SidebarProvider>
          <TechnologyList />
        </SidebarProvider>,
        { at }
      )
    const names = [
      ...nav("").matchAll(/<a[^>]*>(?:<svg.*?<\/svg>)?([^<]+)<\/a>/g),
    ]
    expect(names.map((m) => m[1])).toEqual([
      "Overview",
      "Catalogue",
      "Technology radar",
      "Usage analysis",
    ])
    expect(nav("")).toMatch(/aria-current="page"[^>]*>.*?Catalogue/)
    expect(nav("?page=radar")).toMatch(
      /href="\/w\/acme\/technologies\?page=radar"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/w\/acme\/technologies\?page=radar"/
    )
    // A technology's own page is part of the catalogue.
    expect(nav("?technology=kotlin&tab=usage")).toMatch(
      /aria-current="page"[^>]*>.*?Catalogue/
    )
  })

  it("have an inspector only in the catalogue, when something is picked or started", () => {
    const has = (query: string) =>
      technologyModule.hasDetails!(new URLSearchParams(query))
    expect(has("")).toBe(false)
    expect(has("technology=kotlin")).toBe(true)
    expect(has("new=technology")).toBe(true)
    expect(has("technology=kotlin&tab=usage")).toBe(true)
    expect(has("page=overview")).toBe(false)
    // The radar keeps its width: what is picked there opens over it.
    expect(has("page=radar&technology=kotlin")).toBe(false)
    expect(has("page=usage")).toBe(false)
  })

  it("say that they are loading until the catalogue and the owners are there", () => {
    for (const at of ["?page=overview", "?page=radar", "?page=usage"]) {
      expect(main(at, null)).toContain('data-slot="skeleton"')
    }
  })
})

describe("the catalogue", () => {
  it("lists every technology with its figures and a way to its own page", () => {
    const html = main()
    expect(html).toContain("Technology catalogue")
    for (const name of ["gRPC", "Java", "JDBC", "Kotlin", "Quarkus", "Redis"]) {
      expect(html).toContain(`>${name}<`)
    }
    expect(html).toContain("2 E / 1 R")
    expect(html).toContain("6 technologies")
    expect(html).toContain(
      'href="/w/acme/technologies?technology=kotlin&tab=overview"'
    )
    expect(html).toContain("Open Kotlin: usage and related technologies")
  })

  it("takes a filter from the address, as the overview's links ask for", () => {
    const unused = main("?usage=unused")
    expect(unused).toContain("1 of 6 technologies shown")
    expect(unused).toContain(">Redis<")
    expect(unused).not.toContain(">Kotlin<")
    expect(main("?lifecycle=deprecated&usage=used")).toContain(">JDBC<")
    expect(main("?radar=trial")).toContain("2 of 6 technologies shown")
    expect(main("?category=language")).toContain("2 of 6 technologies shown")
    expect(main("?category=tool")).toContain("No technology matches.")
  })

  it("marks the picked row, and says so when there is nothing yet", () => {
    expect(main("?technology=kotlin")).toMatch(
      /aria-selected="true"[^>]*>.*?Kotlin/
    )
    expect(main(undefined, empty)).toContain(
      "This workspace has no technologies yet."
    )
  })
})

describe("the inspector", () => {
  const details = (at: string, data?: ReturnType<typeof shop> | null) =>
    page(<TechnologyDetails workspace="acme" />, { at, data })

  it("holds the picked technology's fields, its usage and why it cannot be deleted", () => {
    const html = details("?technology=kotlin")
    expect(html).toContain('value="Kotlin"')
    expect(html).toContain("A language for the JVM.")
    expect(html).toContain("Open https://kotlinlang.org")
    expect(html).toContain("View assignments")
    expect(html).toContain("3 direct assignments")
    expect(html).toContain(
      "In use — remove or replace assignments before deleting."
    )
    expect(html).toContain(
      'href="/w/acme/technologies?technology=kotlin&tab=usage"'
    )
  })

  it("leaves the usage out on the technology's own page, where it is in the middle", () => {
    const html = details("?technology=kotlin&tab=usage")
    expect(html).toContain('value="Kotlin"')
    expect(html).not.toContain("View assignments")
  })

  it("lets an unused technology be deleted, and starts a new one empty", () => {
    const unused = details("?technology=redis")
    expect(unused).toContain("Nothing has it yet")
    expect(unused).not.toContain("In use —")
    const fresh = details("?new=technology")
    expect(fresh).toContain("New technology")
    expect(fresh).toContain("Cancel")
  })

  it("says what to do without a pick, and when the picked one is gone", () => {
    expect(details("")).toContain("Pick a technology")
    expect(details("?technology=gone")).toContain("no longer in the catalogue")
    expect(details("?technology=kotlin", null)).toContain(
      'data-slot="skeleton"'
    )
  })

  it("shows every field of a technology that has them all", async () => {
    const full = technology("Kafka", {
      category: "protocol_integration",
      lifecycle: "deprecated",
      radar: "hold",
      icon: "radio",
      aliases: ["Apache Kafka", "kafka-streams"],
      tags: ["messaging"],
      notes: "Moving away",
      radarRationale: "Too much to run",
      reviewDate: "2027-06-30",
    })
    // The rarer fields are in the fold.
    const html = await htmlAfterClick(
      inPage(
        <TechnologyForm
          workspace="acme"
          technology={full}
          usage="/usage"
          onCreated={nothing}
          onDeleted={nothing}
          onCancel={nothing}
        />
      ),
      "button",
      /^Metadata/
    )
    expect(html).toContain('value="Apache Kafka, kafka-streams"')
    expect(html).toContain('value="messaging"')
    expect(html).toContain("Moving away")
    expect(html).toContain("Too much to run")
    expect(html).toContain('value="2027-06-30"')
    expect(html).toContain("Protocol / integration")
  })
})

describe("the picker of technologies", () => {
  const picker = (value: string[], data?: ReturnType<typeof shop> | null) =>
    page(
      <TechnologyPicker
        workspace="acme"
        value={value}
        onChange={nothing}
        shown={3}
        id="technologies"
      />,
      { data }
    )

  it("says so for a chosen one the catalogue no longer has, and while the catalogue loads", () => {
    expect(picker(["gone", "kotlin"])).toContain("No longer in the catalogue")
    expect(picker(["kotlin"], null)).toContain('data-slot="skeleton"')
  })

  it("marks a retired one too", () => {
    const { owners, technologies } = shop()
    const retired = technologies.map((t) =>
      t.id === "java" ? { ...t, lifecycle: "retired" as const } : t
    )
    expect(picker(["java"], { owners, technologies: retired })).toContain(
      "Retired"
    )
  })

  it("lists what is chosen in order, each a link to the catalogue", () => {
    const html = picker(["quarkus", "kotlin"])
    expect(html.indexOf(">Quarkus<")).toBeLessThan(html.indexOf(">Kotlin<"))
    expect(html).toContain('href="/w/acme/technologies?technology=kotlin"')
    expect(html).toContain("Technologies, in order")
  })

  it("marks one that is deprecated, and says when more are chosen than a diagram shows", () => {
    const html = picker(["jdbc", "kotlin", "quarkus", "java"])
    expect(html).toContain("Deprecated")
    expect(html).toMatch(/first 3|\+1/)
  })

  it("is empty without a choice", () => {
    expect(picker([])).not.toContain("Technologies, in order")
  })
})

describe("merging", () => {
  it("opens for the technology that stays", () => {
    const [target] = shop().technologies.filter((t) => t.id === "kotlin")
    // A dialog is drawn outside the page, so only its making is checked here; what it
    // shows and does is in the browser tests.
    expect(() =>
      page(<MergeDialog workspace="acme" target={target} onClose={nothing} />)
    ).not.toThrow()
  })

  const target = technology("PostgreSQL", {
    radar: "adopt",
    category: "data_storage",
  })
  const impactOf = (
    preview: Partial<TechnologyMerge>,
    take: Record<string, string> = {}
  ) => (
    <MergeImpact
      target={target}
      preview={{
        target,
        sources: [technology("Postgres"), technology("PostgreSQL 16")],
        sourceAssignments: 3,
        affectedOwners: 2,
        duplicatesRemoved: 1,
        targetAssignments: 3,
        conflicts: [],
        merged: false,
        ...preview,
      }}
      take={take}
      onTake={nothing}
      aliases={false}
      onAliases={nothing}
    />
  )
  const impact = (...args: Parameters<typeof impactOf>) =>
    page(impactOf(...args)).replaceAll(/<[^>]+>/g, " ")

  it("says what the merge will change, in the server's figures", () => {
    const words = impact({}).replaceAll(/\s+/g, " ")
    expect(words).toContain(
      "3 source assignments · 2 distinct owners · 1 duplicate assignment removed"
    )
    expect(words).toContain(
      "3 assignments of PostgreSQL after the merge · 2 source entries removed"
    )
    expect(words).toContain("No metadata conflict")
    expect(words).toContain("Keep the source names as aliases of PostgreSQL")
    const one = impact({
      sources: [technology("Postgres")],
      sourceAssignments: 1,
      affectedOwners: 1,
      duplicatesRemoved: 0,
      targetAssignments: 1,
    }).replaceAll(/\s+/g, " ")
    expect(one).toContain("1 source assignment · 1 distinct owner")
    expect(one).toContain(
      "1 assignment of PostgreSQL after the merge · 1 source entry removed"
    )
  })

  it("offers, per field in conflict, the target's value or a source's, in words", async () => {
    const conflicts = {
      conflicts: [
        {
          field: "radar",
          target: "adopt",
          sources: [{ id: "pg16", name: "PostgreSQL 16", value: "trial" }],
        },
        {
          field: "category",
          target: null,
          sources: [{ id: "pg", name: "Postgres", value: "data_storage" }],
        },
        {
          field: "lifecycle",
          target: "active",
          sources: [{ id: "pg", name: "Postgres", value: "deprecated" }],
        },
        {
          field: "description",
          target: "A database",
          sources: [{ id: "pg", name: "Postgres", value: "x".repeat(60) }],
        },
        // A field this dialog has no words for is left to the target.
        {
          field: "unheard",
          target: "a",
          sources: [{ id: "pg", name: "Postgres", value: "b" }],
        },
      ],
    }
    const words = impact(conflicts).replaceAll(/\s+/g, " ")
    /** What the select of a field offers, once opened. */
    const offered = (field: string) =>
      optionsOf(
        inPage(impactOf(conflicts)),
        `${field} of PostgreSQL after the merge`
      )
    expect(words).toContain("4 Metadata conflicts")
    expect(words).toContain("Radar: keep target Adopt")
    expect(await offered("Radar")).toContain(
      "Radar: use Trial (from PostgreSQL 16)"
    )
    expect(words).toContain("Category: keep target none")
    expect(await offered("Category")).toContain(
      "Category: use Data / storage (from Postgres)"
    )
    expect(await offered("Lifecycle")).toContain(
      "Lifecycle: use Deprecated (from Postgres)"
    )
    expect(await offered("Description")).toContain(
      `Description: use ${"x".repeat(40)}… (from Postgres)`
    )
    expect(words).not.toContain("unheard")
  })
})
