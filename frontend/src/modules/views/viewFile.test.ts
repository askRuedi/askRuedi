import { describe, expect, it } from "vitest"

import type { ViewDetail } from "@/api/types"
import { svgOf } from "./svg"
import { containerView } from "./testViews"
import { effectOf } from "./Transfer"
import { fileNameOf, planImport, viewFile } from "./viewFile"

const { model, detail, web, orders, mail, r2 } = containerView()
/** The view with a point and a routing set by hand on one line. */
const view: ViewDetail = {
  ...detail,
  lines: detail.lines.map((l) =>
    l.id === r2.id
      ? {
          ...l,
          sourceSide: "bottom" as const,
          sourceAt: 25,
          routing: "straight" as const,
        }
      : l
  ),
}
const text = (file: unknown) => JSON.stringify(file)

describe("the JSON export of a view", () => {
  it("says what it is, and holds every card and every line that is not automatic", () => {
    const file = viewFile(view, model)
    expect(file).toMatchObject({
      format: "askruedi-view",
      version: 1,
      view: { name: "Online Store: containers", kind: "container" },
    })
    expect(file.elements).toHaveLength(view.elements.length)
    expect(file.elements[0]).toEqual({
      element: web.id,
      name: "Web App",
      x: 0,
      y: 0,
    })
    expect(file.lines).toEqual([
      {
        relationship: r2.id,
        source: "Web App",
        target: "Order Service",
        sourceSide: "bottom",
        sourceAt: 25,
        targetSide: null,
        targetAt: null,
        routing: "straight",
      },
    ])
  })

  it("is named after the view", () => {
    expect(fileNameOf(view, "json")).toBe("online-store-containers.json")
    expect(fileNameOf({ name: "Zürich: Übersicht / v2" }, "png")).toBe(
      "zurich-ubersicht-v2.png"
    )
    expect(fileNameOf({ name: "???" }, "svg")).toBe("view.svg")
  })
})

describe("an import, before it is confirmed", () => {
  it("comes back as the layout it was exported from", () => {
    const plan = planImport(text(viewFile(view, model)), detail)
    expect(plan.layout.elements).toEqual(
      view.elements.map(({ element, x, y }) => ({ element, x, y }))
    )
    expect(plan.layout.lines).toEqual([
      {
        relationship: r2.id,
        sourceSide: "bottom",
        sourceAt: 25,
        targetSide: null,
        targetAt: null,
        routing: "straight",
      },
    ])
    expect(plan).toMatchObject({
      from: "Online Store: containers",
      added: 0,
      removed: 0,
      kept: view.elements.length,
      lines: 1,
    })
  })

  it("counts what it would add to the view and take off it", () => {
    const file = viewFile(view, model)
    const changed = {
      ...file,
      elements: [
        ...file.elements.filter((e) => e.element !== orders.id),
        { element: mail.id, name: "Mail Service", x: 5, y: 5 },
      ],
    }
    const plan = planImport(text(changed), detail)
    expect(plan).toMatchObject({ added: 1, removed: 1 })
    const [first, second, third] = effectOf(plan)
    expect(first).toContain(`${view.elements.length} elements`)
    expect(first).toContain("1 added, 1 taken off")
    expect(second).toContain("1 relationship keeps")
    expect(third).toBe("Name, description and the model are not changed.")
  })

  it("is refused, with the reason, for a file that is not an exported view", () => {
    expect(() => planImport("{ not json", detail)).toThrow(
      "This file is not JSON."
    )
    expect(() => planImport(text({ elements: [] }), detail)).toThrow(
      "not a view exported from askRuedi"
    )
    expect(() => planImport(text([1, 2]), detail)).toThrow(
      "not a view exported from askRuedi"
    )
    const file = viewFile(view, model)
    expect(() => planImport(text({ ...file, version: 2 }), detail)).toThrow(
      "version 2"
    )
  })

  it("is refused for a view of another kind", () => {
    const file = viewFile(view, model)
    expect(() =>
      planImport(text(file), { ...detail, kind: "system_context" })
    ).toThrow(
      "This file holds a container diagram; this view is a system context."
    )
  })

  it("is refused for a file whose entries are not whole", () => {
    const file = viewFile(view, model)
    expect(() =>
      planImport(text({ ...file, elements: [{ element: web.id }] }), detail)
    ).toThrow("Element 1 of this file has no id or no position.")
    expect(() =>
      planImport(
        text({ ...file, lines: [{ relationship: r2.id, routing: "wavy" }] }),
        detail
      )
    ).toThrow("Line 1 of this file")
    expect(() =>
      planImport(text({ ...file, elements: undefined }), detail)
    ).toThrow("no list of elements")
  })
})

describe("the picture of a view", () => {
  // No browser here: colours stay as they are written, and every character is 6 wide.
  const page = {
    colour: (value: string) => value,
    width: (value: string) => value.length * 6,
  }
  const svg = svgOf(view, model, page)

  it("is an SVG of its own, with the view's name in it", () => {
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain("<title>Online Store: containers</title>")
    expect(svg).toContain("[Container diagram: Online Store]")
  })

  it("draws every card with its name and its C4 type, and every line", () => {
    expect(svg.match(/rx="6"/g)).toHaveLength(view.elements.length)
    expect(svg).toContain(">Web App<")
    expect(svg).toContain(">CONTAINER<")
    expect(svg).toContain("PERSON · EXTERNAL")
    expect(svg.match(/marker-end="url\(#arrow\)"/g)).toHaveLength(
      view.lines.length
    )
    expect(svg).toContain(">places orders<")
  })

  it("draws the line from the point chosen for it, the way chosen for it", () => {
    // Web App is at 0,0 and 240 wide: 25% along its bottom side is 60,128.
    expect(svg).toMatch(/<path d="M60,128 L[-\d.]+,[-\d.]+" fill="none"/)
  })

  it("has nothing of the editor in it", () => {
    expect(svg).not.toMatch(/handle|react-flow|outline|selected/)
  })

  it("cuts a name that is too long for its card", () => {
    const long = svgOf(
      view,
      {
        ...model,
        elements: model.elements.map((e) =>
          e.id === web.id ? { ...e, name: "W".repeat(80) } : e
        ),
      },
      page
    )
    expect(long).toMatch(/>W+…</)
    expect(long).not.toContain("W".repeat(80))
  })
})
