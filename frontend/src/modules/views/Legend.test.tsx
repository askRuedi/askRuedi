import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { PALETTE } from "../model/c4Colour"
import { Legend } from "./Legend"

/** The legend's labels, in the order shown. */
const labels = (html: string) =>
  [...html.matchAll(/<li[^>]*><span[^>]*><\/span>([^<]+)<\/li>/g)].map(
    (m) => m[1]
  )

describe("the legend", () => {
  it("shows only the kinds that are on the view", () => {
    const html = renderToString(
      <Legend rows={["softwareSystem", "externalPerson", "softwareSystem"]} />
    )
    expect(labels(html)).toEqual(["Software System", "External Person"])
  })

  it("lists them in C4's order with C4's names, whatever order the cards come in", () => {
    const html = renderToString(
      <Legend
        rows={[
          "externalComponent",
          "component",
          "externalContainer",
          "container",
          "externalSoftwareSystem",
          "softwareSystem",
          "externalPerson",
          "person",
        ]}
      />
    )
    expect(labels(html)).toEqual([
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

  it("draws each entry as a filled swatch in the element's colours, never dashed", () => {
    const html = renderToString(
      <Legend rows={["person", "externalSoftwareSystem"]} />
    )
    expect(html).toContain(PALETTE.person.className)
    expect(html).toContain(PALETTE.externalSoftwareSystem.className)
    expect(html).not.toContain("dashed")
  })

  it("leaves out what has no colour, and shows nothing for an empty view", () => {
    expect(
      labels(renderToString(<Legend rows={[null, "container"]} />))
    ).toEqual(["Container"])
    expect(renderToString(<Legend rows={[]} />)).toBe("")
  })
})
