import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { Overview } from "./Overview"
import { bookshop } from "./testModel"

describe("the overview", () => {
  it("shows people, internal systems and external systems, as the tree names them", () => {
    const { model } = bookshop()
    const html = renderToString(
      <MemoryRouter>
        <Overview model={model} loading={false} selectedId={null} />
      </MemoryRouter>
    )
    const headings = [...html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(
      (m) => m[1]
    )
    expect(headings).toEqual(["People", "Internal systems", "External systems"])
    expect(html.indexOf("Online Store")).toBeLessThan(
      html.indexOf("External systems")
    )
    expect(html.indexOf("Payment Provider")).toBeGreaterThan(
      html.indexOf("External systems")
    )
  })
})
