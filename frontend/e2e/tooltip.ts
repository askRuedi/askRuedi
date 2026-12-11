import { expect, type Locator } from "@playwright/test"

/** Moves the pointer over `target` and expects its tooltip to say exactly `text`. */
export async function expectTooltip(target: Locator, text: string) {
  await target.hover()
  await expect(
    // One that is on its way out may still be in the page: the open one is meant.
    target.page().locator('[data-slot="tooltip-content"][data-open]')
  ).toHaveText(text)
}
