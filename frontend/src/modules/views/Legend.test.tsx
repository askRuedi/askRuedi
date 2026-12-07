import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { LEGEND, Legend } from "./Legend"

describe("the legend", () => {
  it("names what a card is and where it stands, without mixing the two", () => {
    expect(LEGEND.map((item) => item.label)).toEqual([
      "Person",
      "External person",
      "Internal software",
      "External software",
    ])
  })

  it("draws a person green whether internal or external, and what is external dashed", () => {
    const swatch = (label: string) =>
      LEGEND.find((item) => item.label === label)!.swatch
    expect(swatch("Person")).toContain("border-person")
    expect(swatch("External person")).toContain("border-person")
    expect(swatch("Internal software")).toContain("border-internal")
    expect(swatch("External software")).toContain("border-external")
    for (const item of LEGEND) {
      expect(item.swatch.includes("border-dashed")).toBe(
        item.label.startsWith("External")
      )
    }
  })

  it("shows every entry", () => {
    const html = renderToString(<Legend />)
    for (const item of LEGEND) expect(html).toContain(item.label)
  })
})
