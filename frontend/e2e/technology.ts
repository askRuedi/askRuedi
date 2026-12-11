import type { Locator } from "@playwright/test"

/**
 * Gives the form in `details` one more technology through its picker: the catalogue's entry
 * of exactly that name, or a new one when the catalogue has none.
 */
export async function pickTechnology(details: Locator, name: string) {
  const page = details.page()
  await (await openTechnologySearch(details)).fill(name)
  const exact = new RegExp(
    `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`
  )
  await page
    .getByRole("option", { name: `Create “${name}”` })
    .or(page.getByRole("option", { name: exact }))
    .first()
    .click()
  // A new one is created first; it is in the list once that is done.
  await details
    .getByRole("list", { name: "Technologies, in order" })
    .getByRole("link", { name, exact: true })
    .waitFor()
}

/**
 * Opens the search of the form in `details`, if it is not open, and answers its box. The
 * box and its choices are in a popover, outside the form.
 */
export async function openTechnologySearch(details: Locator) {
  const search = details.page().getByRole("combobox", { name: "Technologies" })
  if (!(await search.isVisible())) {
    await details
      .getByRole("button", { name: "Technologies", exact: true })
      .click()
  }
  return search
}

/** The technologies the form in `details` lists, in their order. */
export async function pickedTechnologies(details: Locator): Promise<string[]> {
  const rows = details
    .getByRole("list", { name: "Technologies, in order" })
    .getByRole("listitem")
  return Promise.all(
    (await rows.all()).map(async (row) =>
      (await row.getByRole("link").innerText()).trim()
    )
  )
}
