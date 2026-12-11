import { describe, expect, it } from "vitest"

import {
  anchorOfHandle,
  ANCHORS,
  CORNER_INSET,
  exitSide,
  handleOf,
  pointOf,
  spread,
} from "./anchors"

const box = { id: "c", x: 100, y: 200, width: 240, height: 128 }

describe("the points of a card", () => {
  it("are sixteen: the four corners and three more on every side", () => {
    expect(ANCHORS).toHaveLength(16)
    expect(new Set(ANCHORS.map(handleOf)).size).toBe(16)
    const places = ANCHORS.map((a) => {
      const p = pointOf(box, a)
      return `${Math.round(p.x)},${Math.round(p.y)}`
    })
    expect(new Set(places).size).toBe(16)
    for (const side of ["top", "bottom"] as const) {
      expect(
        ANCHORS.filter((a) => a.side === side)
          .map((a) => a.at)
          .sort((a, b) => a - b)
      ).toEqual([0, 25, 50, 75, 100])
    }
    for (const side of ["left", "right"] as const) {
      expect(
        ANCHORS.filter((a) => a.side === side)
          .map((a) => a.at)
          .sort((a, b) => a - b)
      ).toEqual([25, 50, 75])
    }
  })

  it("lie at the quarters of each side, as on a rectangle in draw.io", () => {
    expect(pointOf(box, { side: "top", at: 25 })).toEqual({ x: 160, y: 200 })
    expect(pointOf(box, { side: "top", at: 50 })).toEqual({ x: 220, y: 200 })
    expect(pointOf(box, { side: "bottom", at: 75 })).toEqual({ x: 280, y: 328 })
    expect(pointOf(box, { side: "left", at: 25 })).toEqual({ x: 100, y: 232 })
    expect(pointOf(box, { side: "right", at: 75 })).toEqual({ x: 340, y: 296 })
  })

  it("lie on the rounded outline at a corner, not in the space outside it", () => {
    const corner = pointOf(box, { side: "bottom", at: 100 })
    expect(corner.x).toBeCloseTo(340 - CORNER_INSET)
    expect(corner.y).toBeCloseTo(328 - CORNER_INSET)
    expect(CORNER_INSET).toBeGreaterThan(1)
    expect(CORNER_INSET).toBeLessThan(2)
  })

  it("are named by a handle each, and found again by it", () => {
    for (const anchor of ANCHORS) {
      expect(anchorOfHandle(handleOf(anchor))).toEqual(anchor)
    }
    expect(handleOf({ side: "top", at: 25 })).toBe("t25")
    expect(anchorOfHandle("l0")).toBeNull()
    expect(anchorOfHandle("x50")).toBeNull()
    expect(anchorOfHandle(null)).toBeNull()
  })
})

describe("the side a line leaves by", () => {
  it("is the point's own side, except at a corner, which faces where the line goes", () => {
    const from = { x: 340, y: 328 }
    expect(exitSide({ side: "bottom", at: 50 }, from, { x: 900, y: 0 })).toBe(
      "bottom"
    )
    expect(
      exitSide({ side: "bottom", at: 100 }, from, { x: 900, y: 340 })
    ).toBe("right")
    expect(
      exitSide({ side: "bottom", at: 100 }, from, { x: 350, y: 900 })
    ).toBe("bottom")
    expect(exitSide({ side: "top", at: 0 }, from, { x: 0, y: 320 })).toBe(
      "left"
    )
  })
})

describe("the points lines without one of their own are given", () => {
  it("is the middle for one line", () => {
    expect(spread("bottom", 1)).toEqual([50])
  })

  it("are apart for two and three lines on one side", () => {
    expect(spread("bottom", 2)).toEqual([25, 75])
    expect(spread("right", 3)).toEqual([25, 50, 75])
  })

  it("include the corners once the quarter points run out", () => {
    expect(spread("top", 5)).toEqual([0, 25, 50, 75, 100])
    expect(new Set(spread("top", 4)).size).toBe(4)
  })

  it("leave a point taken by hand to the line that has it", () => {
    expect(spread("bottom", 1, [50])).not.toContain(50)
    expect(spread("bottom", 2, [25])).toEqual([50, 75])
  })

  it("are shared, in order, when a side has more lines than points", () => {
    const shared = spread("left", 5)
    expect(shared).toHaveLength(5)
    expect([...shared].sort((a, b) => a - b)).toEqual(shared)
  })
})
