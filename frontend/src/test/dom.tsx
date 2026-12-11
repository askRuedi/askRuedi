import type { ReactElement } from "react"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { TooltipProvider } from "@/components/ui/tooltip"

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

/**
 * The page's HTML after a click on every control of this role and name: what a fold or a
 * popup holds is only there once it is open.
 */
export async function htmlAfterClick(
  ui: ReactElement,
  role: string,
  name: string | RegExp
) {
  cleanup()
  render(ui)
  for (const control of screen.getAllByRole(role, { name })) {
    await userEvent.click(control)
  }
  const html = document.body.innerHTML
  cleanup()
  return html
}

/**
 * What the tooltip says once the pointer is over the element with this text. The page
 * shows tooltips at once, as the application does.
 */
export async function tooltipOf(ui: ReactElement, text: string | RegExp) {
  cleanup()
  render(<TooltipProvider>{ui}</TooltipProvider>)
  await userEvent.hover(screen.getAllByText(text)[0])
  const tip = await waitFor(() => {
    const shown = document.querySelector('[data-slot="tooltip-content"]')
    if (!shown) throw new Error("no tooltip")
    return shown.textContent
  })
  cleanup()
  return tip
}
