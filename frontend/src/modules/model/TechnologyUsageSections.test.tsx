import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { Model } from "@/api/types"
import { technologySections } from "./TechnologyUsage"
import { bookshop } from "./testModel"

/** What Model adds to a technology's details in the catalogue, as text. */
function sections(technology: string, model?: Model) {
  const client = new QueryClient()
  if (model) client.setQueryData(["workspaces", "acme", "model"], model)
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        {technologySections.map(({ title, Section }) => (
          <section key={title} aria-label={title}>
            <Section workspace="acme" subjectId={technology} />
          </section>
        ))}
      </MemoryRouter>
    </QueryClientProvider>
  )
    .replaceAll("<!-- -->", "")
    .replaceAll("&amp;", "&")
}

describe("what Model says about a technology in the catalogue", () => {
  const { model, web, database, stores } = bookshop()

  it("lists the elements and relationships that have it, each a link to where it is edited", () => {
    const react = sections("tech:react", model)
    expect(react).toContain(`href="/w/acme/model?scope=${web.id}"`)
    expect(react).toContain("Online Store / Web App")
    expect(react).toContain("Container")
    const jdbc = sections("tech:jdbc", model)
    expect(jdbc).toContain(
      `href="/w/acme/model?all=relationships&relationship=${stores.id}"`
    )
    expect(jdbc).toContain("Online Store / Web App → Online Store / Orders DB")
    expect(jdbc).toContain("Relationship: Reads and writes")
    expect(jdbc).not.toContain(database.id + '"')
  })

  it("counts the software systems it touches", () => {
    // The database is in one system; the relationship's ends are in the same one.
    expect(sections("tech:postgresql", model)).toMatch(
      /Systems<\/dt><dd[^>]*>1</
    )
    expect(sections("tech:jdbc", model)).toMatch(/Systems<\/dt><dd[^>]*>1</)
    expect(sections("tech:unused", model)).toMatch(/Systems<\/dt><dd[^>]*>0</)
  })

  it("says so when nothing has it, and while the model is not there", () => {
    expect(sections("tech:unused", model)).toContain(
      "No element and no relationship has it."
    )
    expect(sections("tech:react")).toContain('data-slot="skeleton"')
  })
})
