// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import type { ViewDetail } from "@/api/types"
import { browserPage, svgOf } from "./svg"
import { containerView } from "./testViews"
import { effectOf } from "./Transfer"
import { download, fileNameOf, planImport, pngOf, viewFile } from "./viewFile"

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

describe("the page a picture is drawn for", () => {
  afterEach(() => vi.restoreAllMocks())

  /** A canvas that paints every colour as one grey and measures seven pixels a letter. */
  function canvas() {
    const context = {
      font: "",
      fillStyle: "",
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      getImageData: () => ({ data: [17, 104, 189, 255] }),
      measureText: (value: string) => ({ width: value.length * 7 }),
    }
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context as unknown as CanvasRenderingContext2D
    )
    return context
  }

  it("writes a colour as the page shows it, in a form every reader of SVG takes", () => {
    canvas()
    const page = browserPage()
    expect(page.colour("var(--c4-system)", "tint-green")).toBe("#1168bd")
    // The probe it asks the page with is gone again.
    expect(document.body.querySelector("span")).toBeNull()
  })

  it("measures a text in the font it is given", () => {
    const context = canvas()
    const page = browserPage()
    expect(page.width("Web App", "600 13px system-ui")).toBe(49)
    expect(context.font).toBe("600 13px system-ui")
  })

  it("draws the whole picture with what the browser says", () => {
    canvas()
    const drawn = svgOf(view, model)
    expect(drawn).toContain('fill="#1168bd"')
    expect(drawn).toContain(">Web App<")
  })
})

describe("a file handed to the browser", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("is saved under its name through a link that is gone again", () => {
    const saved: string[] = []
    vi.stubGlobal("URL", {
      createObjectURL: () => "blob:picture",
      revokeObjectURL: vi.fn(),
    })
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      saved.push(`${this.download} ${this.getAttribute("href")}`)
    })
    download("store.svg", new Blob(["<svg/>"]))
    expect(saved).toEqual(["store.svg blob:picture"])
    expect(document.querySelector("a")).toBeNull()
  })

  it("becomes a PNG twice the size of its SVG, or says that it could not", async () => {
    class Picture {
      src = ""
      width = 300
      height = 200
      decode = async () => {}
    }
    vi.stubGlobal("Image", Picture)
    const drawImage = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D)
    const blob = new Blob(["png"], { type: "image/png" })
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementation((done) => done(blob))
    expect(await pngOf("<svg/>")).toBe(blob)
    const [image, , , wide, high] = drawImage.mock.calls[0]
    expect((image as Picture).src).toContain("data:image/svg+xml")
    expect([wide, high]).toEqual([600, 400])

    toBlob.mockImplementation((done) => done(null))
    await expect(pngOf("<svg/>")).rejects.toThrow("could not be made")
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
    await expect(pngOf("<svg/>")).rejects.toThrow("no canvas")
  })
})
