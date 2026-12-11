import { describe, expect, it } from "vitest"

import {
  drawLines,
  type End,
  JUMP,
  jumpsOf,
  labelSize,
  pathOf,
  type Route,
  routeBetween,
} from "./routes"

const line = (x1: number, y1: number, x2: number, y2: number): Route => ({
  points: [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ],
  radius: 0,
})
const arcs = (path: string) => path.match(/A/g)?.length ?? 0

describe("the way a line runs", () => {
  const source: End = { x: 0, y: 0, side: "bottom" }
  const target: End = { x: 200, y: 300, side: "top" }

  it("is at right angles with rounded corners unless it has a routing of its own", () => {
    for (const routing of [null, "rounded"] as const) {
      const route = routeBetween(source, target, routing)
      expect(route.radius).toBeGreaterThan(0)
      for (let i = 1; i < route.points.length; i++) {
        const a = route.points[i - 1]
        const b = route.points[i]
        expect(a.x === b.x || a.y === b.y).toBe(true)
      }
      expect(pathOf(route)).toContain("Q")
    }
  })

  it("keeps its corners square when orthogonal", () => {
    const route = routeBetween(source, target, "orthogonal")
    expect(route.radius).toBe(0)
    expect(route.points.length).toBeGreaterThan(2)
    expect(pathOf(route)).not.toContain("Q")
  })

  it("goes straight from end to end when straight", () => {
    expect(routeBetween(source, target, "straight").points).toEqual([
      source,
      target,
    ])
  })

  it("bends without corners when curved, leaving each card straight out", () => {
    const { points } = routeBetween(source, target, "curved")
    expect(points.length).toBeGreaterThan(20)
    expect(points[0]).toMatchObject({ x: 0, y: 0 })
    expect(points.at(-1)).toMatchObject({ x: 200, y: 300 })
    // It leaves by the bottom: first down, hardly sideways.
    expect(points[1].y).toBeGreaterThan(points[1].x)
  })

  it("starts and ends exactly at its two ends, whatever the routing", () => {
    for (const routing of [
      null,
      "rounded",
      "orthogonal",
      "straight",
      "curved",
    ] as const) {
      const path = pathOf(routeBetween(source, target, routing))
      expect(path.startsWith("M0,0")).toBe(true)
      expect(path.endsWith("200,300")).toBe(true)
    }
  })
})

describe("the arcs at crossings", () => {
  it("bridge a crossing once: the line running across jumps the one running down", () => {
    const across = line(0, 100, 300, 100)
    const down = line(150, 0, 150, 300)
    expect(jumpsOf([across, down])).toEqual([[150], []])
    // Whichever comes first.
    expect(jumpsOf([down, across])).toEqual([[], [150]])
  })

  it("let the later of two lines that run alike jump", () => {
    const a = line(0, 0, 300, 100)
    const b = line(0, 100, 300, 0)
    const [first, second] = jumpsOf([a, b])
    expect(first).toEqual([])
    expect(second).toHaveLength(1)
  })

  it("draw a small arc at the crossing, bulging upwards on a line running across", () => {
    const path = pathOf(line(0, 100, 300, 100), [150])
    expect(path).toBe(
      `M0,100 L${150 - JUMP},100 A${JUMP},${JUMP} 0 0 1 ${150 + JUMP},100 L300,100`
    )
    // The same bulge when the line runs the other way.
    expect(pathOf(line(300, 100, 0, 100), [150])).toContain(" 0 0 0 ")
  })

  it("are not drawn where lines share an end: there they connect", () => {
    // Two lines out of one point of a card, and two that meet at one.
    expect(jumpsOf([line(0, 0, 300, 0), line(0, 0, 0, 300)])).toEqual([[], []])
    expect(jumpsOf([line(0, 100, 300, 100), line(295, 0, 295, 300)])).toEqual([
      [],
      [],
    ])
  })

  it("are not drawn where lines lie on each other or only touch", () => {
    expect(jumpsOf([line(0, 0, 300, 0), line(100, 0, 400, 0)])).toEqual([
      [],
      [],
    ])
    expect(jumpsOf([line(0, 0, 300, 0), line(150, 0, 150, 300)])).toEqual([
      [],
      [],
    ])
  })

  it("are left out where they would run into a corner or into each other", () => {
    const bent: Route = {
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ],
      radius: 8,
    }
    expect(arcs(pathOf(bent, [96]))).toBe(0)
    expect(arcs(pathOf(bent, [50]))).toBe(1)
    expect(arcs(pathOf(line(0, 0, 300, 0), [100, 104, 200]))).toBe(2)
  })

  it("are found on curved lines too", () => {
    const curve = routeBetween(
      { x: 0, y: 0, side: "bottom" },
      { x: 300, y: 300, side: "top" },
      "curved"
    )
    const across = line(-100, 150, 400, 150)
    const [onCurve, onLine] = jumpsOf([curve, across])
    expect(onCurve.length + onLine.length).toBe(1)
  })
})

describe("the lines of a view as they are drawn", () => {
  const card = (id: string, x: number, y: number) => ({
    id,
    x,
    y,
    width: 240,
    height: 128,
  })

  it("carry an arc where two of them cross, on one of them only", () => {
    const drawn = drawLines(
      [
        {
          id: "across",
          source: { x: 0, y: 200, side: "right" },
          target: { x: 600, y: 200, side: "left" },
          label: "",
        },
        {
          id: "down",
          source: { x: 300, y: 0, side: "bottom" },
          target: { x: 300, y: 400, side: "top" },
          label: "",
        },
      ],
      []
    )
    expect(arcs(drawn.get("across")!.path)).toBe(1)
    expect(arcs(drawn.get("down")!.path)).toBe(0)
  })

  it("put a label at the middle of its line when nothing is in the way", () => {
    const drawn = drawLines(
      [
        {
          id: "a",
          source: { x: 0, y: 0, side: "right" },
          target: { x: 400, y: 0, side: "left" },
          label: "reads",
        },
      ],
      []
    )
    expect(drawn.get("a")).toMatchObject({ labelX: 200, labelY: 0 })
  })

  it("say how much room each line and its label take", () => {
    const drawn = drawLines(
      [
        {
          id: "a",
          source: { x: 100, y: 0, side: "left" },
          target: { x: 100, y: 300, side: "left" },
          label: "reads",
        },
      ],
      []
    )
    const { extent } = drawn.get("a")!
    // The line runs out to the left of both ends, and its label hangs further out still.
    expect(extent.x).toBeLessThan(100 - 24)
    expect(extent.y).toBe(0)
    expect(extent.height).toBe(300)
  })

  it("move a label off a card, off a crossing and off another label", () => {
    const lines = [
      {
        id: "a",
        source: { x: 0, y: 0, side: "right" as const },
        target: { x: 600, y: 0, side: "left" as const },
        label: "reads orders",
      },
      {
        id: "b",
        source: { x: 0, y: 6, side: "right" as const },
        target: { x: 600, y: 6, side: "left" as const },
        label: "writes orders",
      },
    ]
    const size = labelSize("reads orders")
    const free = drawLines(lines, [])
    // The second label does not lie on the first.
    expect(
      Math.abs(free.get("a")!.labelX - free.get("b")!.labelX)
    ).toBeGreaterThanOrEqual(size.width)

    // A card over the middle of the line pushes the label along it.
    const blocked = drawLines([lines[0]], [card("c", 180, -64)])
    const x = blocked.get("a")!.labelX
    expect(x + size.width / 2 <= 180 || x - size.width / 2 >= 420).toBe(true)
  })
})
