import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { Overview } from "./Overview"
import { bookshop } from "./testModel"
import { TONE } from "./tone"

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

  /** The card of the element with this name. */
  const cardOf = (html: string, name: string) =>
    html
      .split("<li")
      .find((li) => li.includes(`>${name}</span>`))!
      .split("</li>")[0]

  const render = (selectedId: string | null, model = bookshop().model) =>
    renderToString(
      <MemoryRouter>
        <Overview model={model} loading={false} selectedId={selectedId} />
      </MemoryRouter>
    )

  it("draws the icon and the left edge of a card in the tone of the element", () => {
    const html = render(null)
    const person = cardOf(html, "Shopper")
    expect(person).toContain(TONE.person.text)
    expect(person).toContain(TONE.person.stripe)
    expect(person).not.toContain(TONE.external.stripe)
    const internal = cardOf(html, "Online Store")
    expect(internal).toContain(TONE.internal.text)
    expect(internal).toContain(TONE.internal.stripe)
    const external = cardOf(html, "Payment Provider")
    expect(external).toContain(TONE.external.text)
    expect(external).toContain(TONE.external.stripe)
    expect(external).toContain("border-dashed")
  })

  it("marks the selected card with a neutral outline, never one of the three tones", () => {
    const { model, shopper, payments } = bookshop()
    for (const selected of [shopper, payments]) {
      const html = render(selected.id, model)
      const card = cardOf(html, selected.name)
      expect(card).toContain("border-foreground")
      expect(card).toContain("ring-foreground/20")
      expect(card).not.toContain("primary")
      // The tone's border classes, such as `border-person/45`; the stripe and icon stay.
      expect(card).not.toMatch(/(?<![-:])border-(person|internal|external)/)
      // Only the selected card is outlined.
      expect(cardOf(html, "Online Store")).not.toContain("ring-foreground")
    }
  })
})
