// @vitest-environment jsdom
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { tooltipOf } from "@/test/dom"
import { BASE_COLOURS, ColourField, tintClass, tintDocument } from "./colours"

const nothing = () => {}

/** The radios of a rendered picker, in order. */
const radios = (html: string) => html.match(/<input[^>]*type="radio"[^>]*>/g)!

describe("the base colours", () => {
  it("are the wheel from the brand's C4 blue, then white and black", () => {
    expect(BASE_COLOURS.map((c) => c.value)).toEqual([
      "blue",
      "violet",
      "magenta",
      "red",
      "amber",
      "yellow",
      "green",
      "teal",
      "white",
      "black",
    ])
  })

  it("each have the class names that draw in them; no colour has none", () => {
    for (const { value } of BASE_COLOURS) {
      expect(tintClass(value)).toBe(`c4-tint c4-tint-${value}`)
    }
    expect(tintClass(null)).toBeUndefined()
    expect(tintClass(undefined)).toBeUndefined()
  })
})

describe("the colour field", () => {
  it("offers every colour as a named radio, the chosen one checked, each swatch in its colour", async () => {
    const html = renderToString(
      <ColourField value="violet" onChange={nothing} hint="Pick one." />
    )
    expect(html).toContain(">Colour<")
    expect(html).toContain("Pick one.")
    expect(radios(html)).toHaveLength(BASE_COLOURS.length)
    expect(radios(html).filter((r) => r.includes("checked"))).toHaveLength(1)
    expect(radios(html)[1]).toContain("checked")
    for (const { value, label } of BASE_COLOURS) {
      expect(html).toContain(`>${label}</span>`)
      expect(html).toContain(`c4-tint-${value}`)
    }
    // A swatch has no words to see: the pointer over it says its name.
    expect(
      await tooltipOf(
        <ColourField value="violet" onChange={nothing} hint="Pick one." />,
        "Blue"
      )
    ).toBe("Blue")
  })

  it("has one more choice in front for no colour of one's own, when it is named", () => {
    const html = renderToString(
      <ColourField
        value={null}
        onChange={nothing}
        none="The workspace's colour"
        hint="Pick one."
        error="must be one of them"
      />
    )
    expect(radios(html)).toHaveLength(BASE_COLOURS.length + 1)
    expect(radios(html)[0]).toContain("checked")
    expect(html).toContain("The workspace&#x27;s colour")
    expect(html).toContain("must be one of them")
  })
})

describe("the document's colour", () => {
  /** Stands in for the document's root element. */
  const root = () => {
    const names = new Set<string>()
    return {
      names,
      classList: {
        add: (...added: string[]) => added.forEach((n) => names.add(n)),
        remove: (...removed: string[]) =>
          removed.forEach((n) => names.delete(n)),
      } as unknown as DOMTokenList,
    }
  }

  it("is set by class names, and taken away again by what setting it returns", () => {
    const html = root()
    const undo = tintDocument("violet", html)
    expect([...html.names]).toEqual(["c4-tint", "c4-tint-violet"])
    undo!()
    expect(html.names.size).toBe(0)
  })

  it("is left alone while the workspace's colour is not known", () => {
    const html = root()
    expect(tintDocument(undefined, html)).toBeUndefined()
    expect(html.names.size).toBe(0)
  })
})
