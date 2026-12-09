import type { Locator } from "@playwright/test"

/**
 * Gives the form in `details` one more technology through its picker: the catalogue's entry
 * of exactly that name, or a new one when the catalogue has none.
 */
export async function pickTechnology(details: Locator, name: string) {
  await details.getByRole("combobox", { name: "Technologies" }).fill(name)
  const exact = new RegExp(
    `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`
  )
  await details
    .getByRole("option", { name: `Create “${name}”` })
    .or(details.getByRole("option", { name: exact }))
    .first()
    .click()
  // A new one is created first; it is in the list once that is done.
  await details
    .getByRole("list", { name: "Technologies, in order" })
    .getByRole("link", { name, exact: true })
    .waitFor()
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
