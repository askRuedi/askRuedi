import { mkdirSync } from "node:fs"
import { join } from "node:path"

import { expect, test, type Page } from "@playwright/test"

import { seedExample } from "./technology-example.ts"
import { chooseOption } from "./select.ts"

// A workspace of its own for each test: the tests run again and again on one server.
let WORKSPACE = ""
test.beforeEach(() => {
  WORKSPACE = `tech-wp3-${crypto.randomUUID().slice(0, 8)}`
})

test.use({ viewport: { width: 1536, height: 960 } })

/** With RUEDI_SCREENSHOTS set to a folder, the states the design shows are saved there. */
async function shot(page: Page, name: string) {
  const folder = process.env.RUEDI_SCREENSHOTS
  if (!folder) return
  mkdirSync(folder, { recursive: true })
  await page.screenshot({ path: join(folder, `${name}.png`) })
}

test("technology findings name their owners, lead to the catalogue and go when the catalogue changes", async ({
  page,
  request,
}) => {
  const { api, technologies } = await seedExample(request, WORKSPACE)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const result = main.getByLabel("Result of the check")
  const rows = main.getByRole("row")

  // A second entry whose name the catalogue's PostgreSQL lists as an alias.
  const postgres = await request.post(`${api}/technologies`, {
    data: { name: "Postgres" },
  })
  expect(postgres.status()).toBe(201)
  const pg = await (
    await request.get(`${api}/technologies/${technologies.PostgreSQL}`)
  ).json()
  expect(
    (
      await request.put(`${api}/technologies/${pg.id}`, {
        data: { ...pg, aliases: ["Postgres"] },
      })
    ).status()
  ).toBe(200)

  await page.goto(`/w/${WORKSPACE}/model?all=health`)
  const report = await (await request.get(`${api}/model/health`)).json()
  await expect(result).toContainText(
    `Errors0Warnings${report.warnings}Suggestions${report.suggestions}`
  )
  // Nothing is reported about Hold in use (Kafka) or an unclassified radar (LLM API).
  await chooseOption(main.getByLabel("Filter by category"), "Technology")
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(1)).toContainText("Deprecated technology in use")
  await expect(rows.nth(1)).toContainText("JDBC")
  await expect(rows.nth(2)).toContainText("Possible duplicate technology")
  await expect(rows.nth(2)).toContainText("Postgres")
  await expect(main.getByText(/^2 of \d+ findings shown/)).toBeVisible()

  // The inspector names the technology and each relationship that has it.
  await main.getByRole("link", { name: "Deprecated technology in use" }).click()
  const finding = details.getByRole("article", { name: "Validation finding" })
  await expect(finding).toContainText(
    "JDBC is Deprecated and still assigned to 2 relationships."
  )
  await expect(finding).toContainText("Deprecated · Hold")
  await expect(finding).toContainText("Affected relationships (2)")
  await expect(finding).toContainText("Order Service → Order Database")
  await expect(finding).toContainText("Order Service → Audit Log")
  await expect(finding.getByRole("textbox")).toHaveCount(0)
  await shot(page, "01-technology-finding")

  // A relationship opens where it is edited.
  await finding.getByRole("link", { name: "Order Service → Audit Log" }).click()
  await expect(page).toHaveURL(/all=relationships&relationship=/)
  await expect(details.getByLabel("Description")).toHaveValue(
    "Order Service to Audit Log"
  )
  await page.goBack()

  // Usage shows the same owners on the technology's page.
  await finding.getByRole("link", { name: "Show usage" }).click()
  await expect(page).toHaveURL(/technologies\?technology=.*&tab=usage/)
  await expect(main).toContainText("Order Service → Order Database")
  await page.goBack()

  // The finding goes when the catalogue says JDBC is active again: a change made elsewhere.
  await finding.getByRole("link", { name: "Open technology" }).click()
  await expect(page).toHaveURL(/technologies\?technology=/)
  await expect(details.getByLabel("Name")).toHaveValue("JDBC")
  await chooseOption(details.getByLabel("Lifecycle"), "Retired")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByText("Saved", { exact: true })).toBeVisible()
  await page.goBack()
  // Retired is a finding of its own.
  await expect(details).toContainText("no longer reported")
  await main.getByRole("link", { name: "Retired technology in use" }).click()
  await expect(finding).toContainText("JDBC is Retired")
  await page.goto(
    `/w/${WORKSPACE}/technologies?technology=${technologies.JDBC}`
  )
  await chooseOption(details.getByLabel("Lifecycle"), "Active")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByText("Saved", { exact: true })).toBeVisible()
  await page.goto(`/w/${WORKSPACE}/model?all=health`)
  await chooseOption(main.getByLabel("Filter by category"), "Technology")
  await expect(rows).toHaveCount(2)

  // The duplicate goes with a merge, here by an agent's call: a recheck shows it.
  await main
    .getByRole("link", { name: "Possible duplicate technology" })
    .click()
  await expect(finding).toContainText(
    'PostgreSQL lists "Postgres" as an alias, and Postgres is a technology of its own.'
  )
  await expect(finding.getByRole("link", { name: "Show usage" })).toHaveCount(0)
  const merged = await request.post(
    `${api}/technologies/${technologies.PostgreSQL}/merge`,
    { data: { sources: [(await postgres.json()).id] } }
  )
  expect(merged.status()).toBe(200)
  await main.getByRole("button", { name: "Recheck model" }).click()
  await expect(details).toContainText("no longer reported")
  await expect(main.getByText("No finding matches")).toBeVisible()
})
