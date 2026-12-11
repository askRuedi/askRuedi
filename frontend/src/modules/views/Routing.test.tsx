// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { LineLayout } from "@/api/types"
import { ROUTINGS, RoutingSection } from "./Routing"

afterEach(cleanup)

const automatic: LineLayout = {
  sourceSide: null,
  sourceAt: null,
  targetSide: null,
  targetAt: null,
  routing: null,
}

function open(layout: LineLayout) {
  const calls = { onRouting: vi.fn(), onReset: vi.fn() }
  render(<RoutingSection layout={layout} pending={false} {...calls} />)
  return calls
}

describe("the routing of the selected line", () => {
  it("offers the five ways a line can run, and nothing about how lines look", () => {
    open(automatic)
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual([
      "C4 default",
      "Rounded orthogonal",
      "Orthogonal",
      "Straight",
      "Curved",
    ])
    expect(ROUTINGS.map((r) => r.value)).toEqual([
      null,
      "rounded",
      "orthogonal",
      "straight",
      "curved",
    ])
    expect(screen.getByText(/stroke and arrows are fixed/)).toBeTruthy()
    expect(screen.getByText(/this view only/i)).toBeTruthy()
  })

  it("marks the one the line has: the default when it has none of its own", () => {
    open(automatic)
    expect(
      screen
        .getByRole("radio", { name: "C4 default" })
        .getAttribute("aria-checked")
    ).toBe("true")
    cleanup()
    open({ ...automatic, routing: "curved" })
    expect(
      screen.getByRole("radio", { name: "Curved" }).getAttribute("aria-checked")
    ).toBe("true")
    expect(
      screen
        .getByRole("radio", { name: "C4 default" })
        .getAttribute("aria-checked")
    ).toBe("false")
  })

  it("hands the chosen routing on", () => {
    const { onRouting } = open(automatic)
    fireEvent.click(screen.getByRole("radio", { name: "Straight" }))
    expect(onRouting).toHaveBeenCalledWith("straight")
    fireEvent.click(screen.getByRole("radio", { name: "C4 default" }))
    expect(onRouting).toHaveBeenLastCalledWith(null)
  })

  it("has nothing to reset while everything is automatic, and says what a reset does", () => {
    open(automatic)
    expect(
      screen.getByRole("button", { name: "Reset routing" })
    ).toHaveProperty("disabled", true)
    expect(
      screen.getByText(/C4 default route and automatic connection points/)
    ).toBeTruthy()
  })

  it("resets a line whose point was set by hand, and says which end that is", () => {
    const { onReset } = open({ ...automatic, targetSide: "top", targetAt: 25 })
    expect(screen.getByText(/set by hand at the target/)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Reset routing" }))
    expect(onReset).toHaveBeenCalledOnce()
  })
})
