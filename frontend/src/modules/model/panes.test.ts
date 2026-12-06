import { describe, expect, it } from "vitest"

import { detailsPlaceholder } from "./panes"
import { bookshop } from "./testModel"

describe("what the details pane says when there is no form to show", () => {
  const { model } = bookshop()

  it("says so when the model could not be loaded", () => {
    expect(detailsPlaceholder(undefined, false, { type: "none" })).toBe(
      "The model could not be loaded."
    )
  })

  it("waits while loading, and otherwise asks to select something", () => {
    expect(detailsPlaceholder(undefined, true, { type: "none" })).toBe("Loading…")
    expect(detailsPlaceholder(model, false, { type: "none" })).toMatch(/^Select an element/)
    expect(detailsPlaceholder(model, false, { type: "missing", what: "group" })).toBe(
      "This group is not in the workspace. It may have been deleted."
    )
  })
})
