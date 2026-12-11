import type { Locator } from "@playwright/test"

/** Opens a select and picks the option that reads exactly `option`. */
export async function chooseOption(select: Locator, option: string) {
  await select.click()
  await select.page().getByRole("option", { name: option, exact: true }).click()
}
