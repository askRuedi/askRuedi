import { describe, expect, it } from "vitest"

import type { ViewLayout } from "@/api/types"
import { layoutOf, NO_STEPS, redone, type Step, taken, undone } from "./history"
import { containerView } from "./testViews"

const at = (x: number): ViewLayout => ({
  elements: [{ element: "e", x, y: 0 }],
  lines: [],
})
const step = (label: string, from: number, to: number): Step => ({
  label,
  before: at(from),
  after: at(to),
})

describe("the steps of an edit", () => {
  it("are undone last first, and redone in the order they were taken", () => {
    let steps = taken(
      taken(NO_STEPS, step("Move", 0, 1)),
      step("Arrange", 1, 2)
    )
    expect(steps.past.map((s) => s.label)).toEqual(["Move", "Arrange"])

    steps = undone(steps)
    expect(steps.past.map((s) => s.label)).toEqual(["Move"])
    expect(steps.future.map((s) => s.label)).toEqual(["Arrange"])

    steps = redone(undone(steps))
    expect(steps.past.map((s) => s.label)).toEqual(["Move"])
    expect(steps.future.map((s) => s.label)).toEqual(["Arrange"])
  })

  it("cannot be redone once something else was done", () => {
    const steps = taken(
      undone(taken(NO_STEPS, step("Move", 0, 1))),
      step("Arrange", 0, 5)
    )
    expect(steps.future).toEqual([])
    expect(steps.past.map((s) => s.label)).toEqual(["Arrange"])
  })

  it("leave out what changed nothing of the layout", () => {
    expect(taken(NO_STEPS, step("Dismiss", 3, 3))).toBe(NO_STEPS)
  })

  it("stay as they are when there is nothing to undo or redo", () => {
    expect(undone(NO_STEPS)).toBe(NO_STEPS)
    expect(redone(NO_STEPS)).toBe(NO_STEPS)
  })
})

describe("the layout of a view", () => {
  it("holds every card with its position, and only the lines that are not automatic", () => {
    const { detail } = containerView()
    const [first, second] = detail.lines.filter(
      (l) => l.relationships.length === 1
    )
    const view = {
      ...detail,
      lines: detail.lines.map((l) =>
        l.id === first.id
          ? { ...l, sourceSide: "bottom" as const, sourceAt: 25 }
          : l.id === second?.id
            ? { ...l, routing: "straight" as const }
            : l
      ),
    }
    const layout = layoutOf(view)
    expect(layout.elements).toEqual(
      detail.elements.map(({ element, x, y }) => ({ element, x, y }))
    )
    expect(layout.lines).toContainEqual({
      relationship: first.relationships[0],
      sourceSide: "bottom",
      sourceAt: 25,
      targetSide: null,
      targetAt: null,
      routing: null,
    })
    expect(layout.lines).toHaveLength(second ? 2 : 1)
  })
})
