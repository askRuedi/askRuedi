import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { element } from "../model/testModel"
import { ElementCard } from "./ElementCard"
import type { CardNodeData } from "./graph"

function card(more: Partial<CardNodeData> = {}): CardNodeData {
  return {
    element: element("container", "Web App", {
      technology: "React",
      description: "Where shoppers browse and buy.",
    }),
    tone: "internal",
    dashed: false,
    width: 240,
    height: 128,
    ...more,
  }
}

describe("a card on the canvas", () => {
  it("shows the name, technology, kind and whether it is internal", () => {
    const html = renderToString(<ElementCard data={card()} selected={false} />)
    expect(html).toContain(">Web App<")
    expect(html).toContain(">React<")
    expect(html).toContain(">Container<")
    expect(html).toContain(">internal<")
    expect(html).toContain(">Where shoppers browse and buy.<")
  })

  it("says external for something external", () => {
    const html = renderToString(
      <ElementCard
        data={card({
          element: element("software_system", "Payment Provider", {
            external: true,
          }),
          tone: "external",
          dashed: true,
        })}
        selected={false}
      />
    )
    expect(html).toContain(">Payment Provider<")
    expect(html).toContain(">Software system<")
    expect(html).toContain(">external<")
    expect(html).toContain("border-dashed")
  })

  it("renders a long name once, cut short, with the full name as its title", () => {
    const name = "N".repeat(255)
    const html = renderToString(
      <ElementCard
        data={card({ element: element("container", name) })}
        selected={false}
      />
    )
    expect(html.split(`>${name}<`)).toHaveLength(2)
    const holder = html.match(new RegExp(`<div[^>]*>${name}<`))![0]
    expect(holder).toContain(`title="${name}"`)
    expect(holder).toMatch(/class="[^"]*\btruncate\b/)
  })

  it("has the fixed width and height", () => {
    const html = renderToString(<ElementCard data={card()} selected={false} />)
    const root = html.match(/^<div[^>]*>/)![0]
    expect(root).toContain("width:240px")
    expect(root).toContain("height:128px")
  })
})
