// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AddPanel } from "./AddPanel"
import { addableElements } from "./choices"
import { containerView } from "./testViews"

afterEach(cleanup)

const { model, detail, mail, support } = containerView()
const onView = detail.elements.map((card) =>
  model.elements.find((e) => e.id === card.element)!
)

function open(suggested: string[] = [mail.id]) {
  const calls = {
    onAdd: vi.fn(),
    onAddSuggested: vi.fn(),
    onDismissSuggested: vi.fn(),
  }
  render(
    <AddPanel
      model={model}
      addable={addableElements(detail, model)}
      suggested={suggested}
      onView={onView}
      pending={false}
      {...calls}
    />
  )
  return calls
}

const section = (name: string) => screen.getByRole("region", { name })

describe("the panel that adds elements", () => {
  it("says that it adds existing elements and creates none", () => {
    open()
    expect(
      screen.getByText(/does not create new\s+model elements/)
    ).toBeTruthy()
  })

  it("lists what is missing first, then what else may be added, then what is on the view", () => {
    open()
    expect(within(section("Suggested")).getByText("Mail Service")).toBeTruthy()
    const eligible = within(section("Eligible"))
    expect(eligible.getByText("Support Agent")).toBeTruthy()
    expect(eligible.queryByText("Mail Service")).toBeNull()
    // What the view cannot show, or shows already, is not offered.
    expect(eligible.queryByText("Checkout Controller")).toBeNull()
    expect(eligible.queryByText("Web App")).toBeNull()
    const there = within(section("Already in this view"))
    expect(there.getByText("Web App")).toBeTruthy()
    expect(there.queryAllByRole("button")).toEqual([])
  })

  it("adds the element whose button is pressed", () => {
    const { onAdd } = open()
    fireEvent.click(screen.getByRole("button", { name: "Add Support Agent" }))
    expect(onAdd).toHaveBeenCalledWith(support.id)
  })

  it("narrows every list as the search is typed", () => {
    open()
    fireEvent.change(screen.getByLabelText("Search eligible elements"), {
      target: { value: "support" },
    })
    expect(
      screen.getByRole("button", { name: "Add Support Agent" })
    ).toBeTruthy()
    expect(screen.queryByText("Mail Service")).toBeNull()
    expect(screen.queryByText("Web App")).toBeNull()
  })

  it("says so when nothing matches", () => {
    open([])
    fireEvent.change(screen.getByLabelText("Search eligible elements"), {
      target: { value: "no such element" },
    })
    expect(screen.getByText("No eligible element matches.")).toBeTruthy()
  })

  it("can stop the suggestions without adding anything", () => {
    const { onDismissSuggested, onAdd } = open()
    fireEvent.click(screen.getByRole("button", { name: "Don’t suggest again" }))
    expect(onDismissSuggested).toHaveBeenCalledOnce()
    expect(onAdd).not.toHaveBeenCalled()
  })
})
