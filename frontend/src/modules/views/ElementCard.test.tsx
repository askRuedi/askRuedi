// @vitest-environment jsdom
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { tooltipOf } from "@/test/dom"
import { PALETTE } from "../model/c4Colour"
import { element } from "../model/testModel"
import { ElementCard } from "./ElementCard"
import type { CardNodeData } from "./graph"

function card(more: Partial<CardNodeData> = {}): CardNodeData {
  return {
    element: element("container", "Web App", {
      technology: "React",
      description: "Where shoppers browse and buy.",
    }),
    paletteRow: "container",
    width: 240,
    height: 128,
    ...more,
  }
}

describe("a card on the canvas", () => {
  it("shows the name, technology, description and kind", () => {
    const html = renderToString(<ElementCard data={card()} selected={false} />)
    expect(html).toContain(">Web App<")
    expect(html).toContain(">React<")
    expect(html).toContain(">Container<")
    expect(html).not.toContain("external")
    expect(html).not.toContain("internal")
    expect(html).toContain(">Where shoppers browse and buy.<")
  })

  it("shows the first three technologies and counts the rest, all of them in the tooltip", async () => {
    const many = card({
      element: element("container", "Order Service", {
        technology: "Kotlin, Quarkus, Java, Docker",
      }),
    })
    const html = renderToString(<ElementCard data={many} selected={false} />)
    expect(html).toContain(">Kotlin, Quarkus, Java +1<")
    expect(
      await tooltipOf(
        <ElementCard data={many} selected={false} />,
        "Kotlin, Quarkus, Java +1"
      )
    ).toBe("Kotlin, Quarkus, Java, Docker")
  })

  it("has no technology line without technologies", () => {
    const bare = card({ element: element("container", "Bare") })
    const html = renderToString(<ElementCard data={bare} selected={false} />)
    expect(html).not.toContain("font-mono")
  })

  it("is filled with its palette row's colours, and nothing else colours it", () => {
    const html = renderToString(<ElementCard data={card()} selected={false} />)
    const root = html.match(/^<div[^>]*>/)![0]
    expect(root).toContain(PALETTE.container.className)
    expect(html).not.toMatch(
      /dashed|stripe|tint|color-mix|muted-foreground|bg-current/
    )
  })

  it("is drawn in the UI's neutral colours when it has no palette row", () => {
    const html = renderToString(
      <ElementCard
        data={card({
          element: element("deployment_node", "AWS"),
          paletteRow: null,
        })}
        selected={false}
      />
    )
    const root = html.match(/^<div[^>]*>/)![0]
    expect(root).toContain("bg-card")
    expect(root).not.toContain("--c4-")
  })

  it("says external for something external, in words only", () => {
    const html = renderToString(
      <ElementCard
        data={card({
          element: element("software_system", "Payment Provider", {
            external: true,
          }),
          paletteRow: "externalSoftwareSystem",
        })}
        selected={false}
      />
    )
    expect(html).toContain(">Payment Provider<")
    expect(html).toContain(">Software System<")
    expect(html).toContain(">external<")
    const root = html.match(/^<div[^>]*>/)![0]
    expect(root).toContain(PALETTE.externalSoftwareSystem.className)
    expect(html).not.toContain("dashed")
  })

  it("renders a long name once, cut short, with the full name as its tooltip", async () => {
    const name = "N".repeat(255)
    const long = (
      <ElementCard
        data={card({ element: element("container", name) })}
        selected={false}
      />
    )
    const html = renderToString(long)
    expect(html.split(`>${name}<`)).toHaveLength(2)
    const holder = html.match(new RegExp(`<div[^>]*>${name}<`))![0]
    expect(await tooltipOf(long, name)).toBe(name)
    expect(holder).toMatch(/class="[^"]*\btruncate\b/)
  })

  it("has the fixed width and height", () => {
    const html = renderToString(<ElementCard data={card()} selected={false} />)
    const root = html.match(/^<div[^>]*>/)![0]
    expect(root).toContain("width:240px")
    expect(root).toContain("height:128px")
  })
})
