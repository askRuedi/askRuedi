import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { PALETTE } from "./c4Colour"
import { Landing } from "./Landing"
import { bookshop } from "./testModel"

describe("the overview", () => {
  it("shows people, internal systems and external systems, as the tree names them", () => {
    const { model } = bookshop()
    const html = renderToString(
      <MemoryRouter>
        <Landing model={model} loading={false} selectedId={null} />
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

  /** The card of the element with this name. */
  const cardOf = (html: string, name: string) =>
    html
      .split("<li")
      .find((li) => li.includes(`>${name}</span>`))!
      .split("</li>")[0]

  const render = (selectedId: string | null, model = bookshop().model) =>
    renderToString(
      <MemoryRouter>
        <Landing model={model} loading={false} selectedId={selectedId} />
      </MemoryRouter>
    )

  it("puts the icon on a small tile filled in the element's colours, and nothing else", () => {
    const html = render(null)
    expect(cardOf(html, "Shopper")).toContain(PALETTE.externalPerson.className)
    expect(cardOf(html, "Support")).toContain(PALETTE.person.className)
    expect(cardOf(html, "Online Store")).toContain(
      PALETTE.softwareSystem.className
    )
    expect(cardOf(html, "Payment Provider")).toContain(
      PALETTE.externalSoftwareSystem.className
    )
    for (const name of ["Shopper", "Online Store", "Payment Provider"]) {
      expect(cardOf(html, name)).not.toMatch(/dashed|stripe|w-1\b/)
    }
  })

  it("marks the selected card with a neutral outline, never a palette colour", () => {
    const { model, shopper, payments } = bookshop()
    for (const selected of [shopper, payments]) {
      const html = render(selected.id, model)
      const card = cardOf(html, selected.name)
      expect(card).toMatch(/(?<![:\w-])ring-2\b/)
      expect(card).toMatch(/\bring-foreground\b(?!\/)/)
      expect(card).not.toContain("primary")
      // The card's own border is neutral; only the icon's tile has the palette's border.
      const own = card.match(/<a[^>]*>/)![0]
      expect(own).not.toContain("--c4-")
      // Only the selected card is outlined.
      expect(cardOf(html, "Online Store")).not.toMatch(/(?<![:\w-])ring-2\b/)
    }
  })
})
