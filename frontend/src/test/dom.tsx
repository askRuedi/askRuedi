import type { ReactElement } from "react"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

// jsdom has no ResizeObserver; what measures itself gets one that never reports.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/**
 * The options a select offers once it is opened: by its label, or the only one there is.
 * For a test file that runs in jsdom (`// @vitest-environment jsdom`).
 */
export async function optionsOf(ui: ReactElement, name?: string | RegExp) {
  cleanup()
  render(ui)
  await userEvent.click(screen.getByRole("combobox", { name }))
  const options = await screen.findAllByRole("option")
  const texts = options.map((option) => option.textContent ?? "")
  cleanup()
  return texts
}
