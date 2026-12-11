// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { Finding, HealthReport, Model, Technology } from "@/api/types"
import { optionsOf } from "@/test/dom"
import { ModulesContext } from "@/shell/ModulesContext"
import type { RuediModule } from "@/shell/module"
import { FindingDetails, HealthCount, HealthPanel } from "./Health"
import { FINDING_VIEW_SUBJECT } from "./kinds"
import { technology } from "../technology/testData"
import { finding, report as reportOf } from "./testHealth"
import { bookshop } from "./testModel"

const shop = bookshop()
const { model, web, buys } = shop
const report = (findings?: Finding[]) => reportOf(shop, findings)
const KEY = ["workspaces", "acme", "health"]

/** A module that says what it would link to, standing in for Views. */
const views = {
  id: "views",
  detailSections: [
    {
      subject: FINDING_VIEW_SUBJECT,
      title: "Affected view",
      Section: ({ subjectId }: { subjectId: string }) => `link to ${subjectId}`,
    },
    {
      subject: FINDING_VIEW_SUBJECT,
      title: "Open",
      place: "actions",
      Section: ({ subjectId }: { subjectId: string }) => `open ${subjectId}`,
    },
  ],
} as unknown as RuediModule

type Check = {
  data?: HealthReport
  failed?: boolean
  model?: Model
  technologies?: Technology[]
}

function page(
  check: Check,
  what: "panel" | "details" | "count",
  search = "?all=health"
) {
  // As the page is once a check has answered: nothing is read again while it renders.
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retryOnMount: false } },
  })
  client.setQueryData(["workspaces", "acme", "model"], check.model ?? model)
  if (check.data) client.setQueryData(KEY, check.data)
  if (check.technologies) {
    client.setQueryData(
      ["workspaces", "acme", "technologies"],
      check.technologies
    )
  }
  if (check.failed) {
    const query = client.getQueryCache().build(client, { queryKey: KEY })
    query.setState({ status: "error", error: new Error("Server is down") })
  }
  const selectedId = new URLSearchParams(search).get("finding")
  return (
    <QueryClientProvider client={client}>
      <ModulesContext value={[views]}>
        <MemoryRouter initialEntries={[`/w/acme/model${search}`]}>
          {what === "panel" ? (
            <HealthPanel
              workspace="acme"
              model={check.model ?? model}
              selectedId={selectedId}
            />
          ) : what === "details" ? (
            <FindingDetails workspace="acme" />
          ) : (
            <HealthCount workspace="acme" />
          )}
        </MemoryRouter>
      </ModulesContext>
    </QueryClientProvider>
  )
}

const render = (...args: Parameters<typeof page>) =>
  renderToString(page(...args))
    .replaceAll("<!-- -->", "")
    .replaceAll("&amp;", "&")

const figures = (html: string) =>
  [...html.matchAll(/<dt[^>]*>([^<]+)<\/dt><dd[^>]*>([^<]+)<\/dd>/g)].map(
    (m) => `${m[1]} ${m[2]}`
  )

describe("the health page", () => {
  it("shows the figures of the check and a row per finding, warnings first", () => {
    const html = render({ data: report() }, "panel")
    expect(figures(html)).toEqual([
      "Errors 0",
      "Warnings 3",
      "Suggestions 1",
      `Elements checked ${model.elements.length}`,
    ])
    const rows = html.split("<tr").slice(2)
    expect(rows).toHaveLength(4)
    expect(rows[0]).toContain("Warning")
    expect(rows[0]).toContain("Missing technology")
    expect(rows[0]).toContain("Online Store / Web App")
    expect(rows[2]).toContain("Online Store: containers")
    expect(rows[3]).toContain("Suggestion")
    expect(html).toContain("4 findings")
  })

  it("marks the finding the address selects", () => {
    const id = `missing_technology:${web.id}`
    const html = render(
      { data: report() },
      "panel",
      `?all=health&finding=${id}`
    )
    expect(html).toMatch(/data-state="selected"[^>]*>.*Missing technology/s)
    expect(html).toContain("4 findings · 1 selected")
  })

  it("says so when the check found nothing", () => {
    const html = render({ data: report([]) }, "panel")
    expect(html).toContain("No findings")
    expect(html).not.toContain("<table")
    expect(figures(html).slice(0, 2)).toEqual(["Errors 0", "Warnings 0"])
  })

  it("is not healthy while the first check is under way", () => {
    const html = render({}, "panel")
    expect(html).toContain("Checking the model…")
    expect(html).not.toContain("No findings")
    expect(figures(html)).toEqual([
      "Errors —",
      "Warnings —",
      "Suggestions —",
      "Elements checked —",
    ])
  })

  it("is not healthy when the check failed", () => {
    const html = render({ failed: true }, "panel")
    expect(html).toMatch(
      /role="alert"[^>]*><div[^>]*>The model could not be checked/
    )
    expect(html).toContain("Server is down")
    expect(html).toContain("Nothing is known about its health")
    expect(html).not.toContain("No findings")
    expect(figures(html).slice(0, 2)).toEqual(["Errors —", "Warnings —"])
  })

  it("says that an earlier result is not the current one when a recheck failed", () => {
    const html = render({ data: report([]), failed: true }, "panel")
    expect(html).toContain("not the current state")
    expect(html).not.toContain("Checked at")
  })

  it("says when a finding is about something the model no longer has", () => {
    const without = {
      ...model,
      elements: model.elements.filter((e) => e.id !== web.id),
    }
    const html = render({ data: report(), model: without }, "panel")
    expect(html).toContain("No longer in the model")
  })
})

describe("the count beside the shortcut", () => {
  it("is the warnings of the check, said in words too", () => {
    const html = render({ data: report() }, "count")
    expect(html).toContain(">3<")
    expect(html).toContain(", 3 warnings")
    expect(html).not.toContain("error")
  })

  it("is absent without warnings, without an answer and after a failed check", () => {
    expect(render({ data: report([]) }, "count")).not.toContain("warning")
    expect(render({}, "count")).toBe("")
    expect(render({ data: report(), failed: true }, "count")).toBe("")
  })
})

describe("the details of a finding", () => {
  const at = (id: string) => `?all=health&finding=${id}`

  it("asks for a selection without one", () => {
    expect(render({ data: report() }, "details")).toContain("Select a finding")
  })

  it("explains an advisory finding and links to the element, without changing anything", () => {
    const html = render(
      { data: report() },
      "details",
      at(`missing_technology:${web.id}`)
    )
    expect(html).toContain("Missing technology")
    expect(html).toContain("Documentation")
    expect(html).toContain("About missing_technology.")
    expect(html).toContain("Resolve Missing technology.")
    expect(html).toContain(`href="/w/acme/model?scope=${web.id}"`)
    expect(html).toContain("Open element")
    expect(html).toContain("not an error")
    expect(html).not.toContain("<form")
    expect(html).not.toContain("<input")
  })

  it("links a finding about a relationship to the relationship", () => {
    const html = render(
      { data: report() },
      "details",
      at(`missing_relationship_description:${buys.id}`)
    )
    expect(html).toContain(`all=relationships&relationship=${buys.id}`)
    expect(html).toContain("Open relationship")
  })

  it("lets the module that owns views link to the view", () => {
    const html = render(
      { data: report() },
      "details",
      at(`element_missing_from_view:${web.id}:view-1`)
    )
    expect(html).toContain("link to view-1")
    expect(html).toContain("open view-1")
    expect(html).not.toContain("Open element")
  })

  it("says that a finding the check no longer reports is gone", () => {
    const html = render({ data: report([]) }, "details", at("old:finding"))
    expect(html).toContain("no longer reported")
    expect(html).toContain('href="/w/acme/model?all=health"')
  })

  it("offers a recheck when what it is about was deleted since", () => {
    const without = {
      ...model,
      elements: model.elements.filter((e) => e.id !== web.id),
    }
    const html = render(
      { data: report(), model: without },
      "details",
      at(`missing_technology:${web.id}`)
    )
    expect(html).toContain("no longer in the model")
    expect(html).toContain("Recheck model")
    expect(html).not.toContain("Open element")
  })

  describe("about a technology", () => {
    const jdbc = technology("JDBC", { lifecycle: "deprecated", radar: "hold" })
    const { stores, pays } = shop
    const deprecated = finding("deprecated_technology_in_use", {
      technology: jdbc.id,
      owners: [web.id, stores.id, pays.id],
      subject: "JDBC",
    })
    const data = report([deprecated])

    it("names the technology as the catalogue has it and every owner, each a link", () => {
      const html = render(
        { data, technologies: [jdbc] },
        "details",
        at(deprecated.id)
      )
      expect(html).toContain("Deprecated technology in use")
      expect(html).toContain("Affected technology")
      expect(html).toContain("Deprecated · Hold")
      expect(html).toContain(`href="/w/acme/technologies?technology=jdbc"`)
      expect(html).toContain("Affected elements (1)")
      expect(html).toContain(`href="/w/acme/model?scope=${web.id}"`)
      expect(html).toContain("Affected relationships (2)")
      expect(html).toContain("Web App → Orders DB")
      expect(html).toContain("Reads and writes")
      expect(html).toContain(`all=relationships&relationship=${pays.id}`)
      expect(html).toContain("Open technology")
      expect(html).toContain("technology=jdbc&tab=usage")
      expect(html).not.toContain("<input")
    })

    it("leaves out an owner deleted since the check", () => {
      const without = {
        ...model,
        relationships: model.relationships.filter((r) => r.id !== pays.id),
      }
      const html = render(
        { data, technologies: [jdbc], model: without },
        "details",
        at(deprecated.id)
      )
      expect(html).toContain("Affected relationships (1)")
      expect(html).not.toContain(pays.id)
    })

    it("is stale once the catalogue no longer has the technology", () => {
      const html = render(
        { data, technologies: [] },
        "details",
        at(deprecated.id)
      )
      expect(html).toContain("no longer in the model")
      expect(html).not.toContain("Open technology")
    })

    it("can be narrowed to by its category", async () => {
      const both = report([
        deprecated,
        finding("missing_technology", { element: web.id }),
      ])
      const check = { data: both, technologies: [jdbc] }
      expect(render(check, "panel")).toContain("All categories")
      expect(
        await optionsOf(page(check, "panel"), "Filter by category")
      ).toContain("Technology")
    })
  })

  it("does not show an old finding as current when the check failed", () => {
    const html = render({ failed: true }, "details", at("some:finding"))
    expect(html).toContain("The model could not be checked.")
  })
})
