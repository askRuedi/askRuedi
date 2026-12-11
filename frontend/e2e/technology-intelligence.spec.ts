import { mkdirSync } from "node:fs"
import { join } from "node:path"

import { expect, test, type Page } from "@playwright/test"

import { seedExample } from "./technology-example.ts"
import { chooseOption } from "./select.ts"

// A workspace of its own for each test: the tests run again and again on one server.
let WORKSPACE = ""
test.beforeEach(() => {
  WORKSPACE = `tech-wp2-${crypto.randomUUID().slice(0, 8)}`
})

test.use({ viewport: { width: 1536, height: 960 } })

/** With RUEDI_SCREENSHOTS set to a folder, the states the design shows are saved there. */
async function shot(page: Page, name: string) {
  const folder = process.env.RUEDI_SCREENSHOTS
  if (!folder) return
  mkdirSync(folder, { recursive: true })
  await page.screenshot({ path: join(folder, `${name}.png`) })
}

const open = (page: Page, query = "") =>
  page.goto(`/w/${WORKSPACE}/technologies${query}`)

test("the overview, a technology's page and the usage analysis count direct assignments", async ({
  page,
  request,
}) => {
  await seedExample(request, WORKSPACE)
  await open(page, "?page=overview")
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const nav = page.getByRole("navigation", { name: "Technologies" })
  const figure = (label: string) =>
    main
      .locator("dl")
      .locator("a, div")
      .filter({ hasText: label })
      .locator("dd")

  // The four pages, in order; the overview has no inspector.
  await expect(nav.getByRole("link")).toHaveText([
    "Overview",
    "Catalogue",
    "Technology radar",
    "Usage analysis",
  ])
  await expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page"
  )
  await expect(details).toHaveCount(0)

  // The figures of the design's example.
  await expect(figure("Unique technologies")).toHaveText("18")
  await expect(figure("Technologies in use")).toHaveText("16")
  await expect(figure("Unclassified radar")).toHaveText("1")
  await expect(figure("Deprecated in use")).toHaveText("1")
  await expect(
    main.getByText("13 on elements · 14 on relationships")
  ).toBeVisible()
  const most = main.getByRole("region", { name: "Most used technologies" })
  await expect(most.getByRole("link").first()).toContainText("HTTP/2")
  await expect(most.getByRole("link")).toHaveCount(6)
  await expect(
    main.getByRole("img", { name: /18 technologies by category/ })
  ).toHaveAccessibleName(/Language 4, Framework \/ library 3/)
  await shot(page, "01-overview")

  // A figure leads to the catalogue, filtered to what it counts.
  await main.getByRole("link", { name: /Unclassified radar/ }).click()
  await expect(main.getByText("1 of 18 technologies shown")).toBeVisible()
  await expect(main.getByRole("row", { name: /^LLM API/ })).toBeVisible()
  await expect(nav.getByRole("link", { name: "Catalogue" })).toHaveAttribute(
    "aria-current",
    "page"
  )
  await page.goBack()

  // What stands out leads to the usage of that technology.
  const attention = main.getByRole("region", { name: "Requires attention" })
  await expect(
    attention.getByRole("link", { name: /2 unused technologies/ })
  ).toBeVisible()
  await attention
    .getByRole("link", { name: /JDBC — deprecated and in use/ })
    .click()
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("JDBC")
  await expect(main.getByRole("tab", { name: "Usage" })).toHaveAttribute(
    "aria-selected",
    "true"
  )
  const relationships = main.getByRole("region", {
    name: "Relationship assignments",
  })
  await expect(relationships.getByRole("row")).toHaveCount(3)
  await expect(
    relationships.getByRole("row", { name: /Order Service → Audit Log/ })
  ).toContainText("1 of 1")
  await expect(
    main
      .getByRole("region", { name: "Element assignments" })
      .getByText("No direct element assignments.")
  ).toBeVisible()

  // A technology's page is reached from the catalogue and stays part of it.
  await open(page)
  await main
    .getByRole("link", { name: "Open Kotlin: usage and related technologies" })
    .click()
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Kotlin")
  await expect(nav.getByRole("link", { name: "Catalogue" })).toHaveAttribute(
    "aria-current",
    "page"
  )
  await expect(main.getByRole("tab")).toHaveText([
    "Overview",
    "Usage",
    "Related technologies",
  ])
  await expect(figure("Elements")).toHaveText("3")
  await expect(figure("Relationships")).toHaveText("0")
  await expect(figure("Systems")).toHaveText("1")
  await expect(
    main
      .getByRole("region", { name: "Associated systems" })
      .getByRole("link", { name: /Online Shop/ })
  ).toContainText("3 direct element assignments")
  // The inspector is there to edit, and does not say the usage again.
  await expect(details.getByLabel("Name")).toHaveValue("Kotlin")
  await expect(details.getByRole("region", { name: "Usage" })).toHaveCount(0)
  await shot(page, "02-detail-overview")

  await main.getByRole("tab", { name: "Usage" }).click()
  const elements = main.getByRole("region", { name: "Element assignments" })
  await expect(elements.getByRole("row")).toHaveCount(4)
  await expect(
    elements.getByRole("row", { name: /Order Service/ })
  ).toContainText("1 of 4")
  // The views of an owner are those there are; none is made by looking.
  await elements
    .getByRole("row", { name: /Shop API/ })
    .getByText("Show")
    .click()
  await expect(
    elements
      .getByRole("row", { name: /Shop API/ })
      .getByText("Not on any view yet.")
  ).toBeVisible()
  await shot(page, "03-detail-usage")

  await main.getByRole("tab", { name: "Related technologies" }).click()
  const related = main.getByRole("region", { name: "Co-assigned technologies" })
  await expect(related.getByRole("row", { name: /Quarkus/ })).toContainText("2")
  await expect(related.getByRole("row", { name: /Java/ })).toContainText("1")
  await expect(related.getByRole("row")).toHaveCount(4)
  await shot(page, "04-detail-related")

  // From an assignment to its owner in the model.
  await main.getByRole("tab", { name: "Usage" }).click()
  await elements
    .getByRole("link", { name: "Open Order Service in the model" })
    .click()
  await expect(page).toHaveURL(/\/model\?scope=/)
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Order Service" })
  ).toBeVisible()

  // The matrix: rows are owners, also those without technologies; totals say what they count.
  await open(page, "?page=usage")
  await expect(details).toHaveCount(0)
  await chooseOption(main.getByLabel("Filter by system"), "Online Shop")
  await chooseOption(main.getByLabel("Filter by kind"), "Container")
  const matrix = main.getByRole("table", { name: /Which element has which/ })
  await expect(matrix.locator("tbody tr")).toHaveCount(8)
  await expect(
    main.getByText(/8 elements · 8 of 18 technologies shown/)
  ).toBeVisible()
  await expect(matrix.getByRole("row", { name: /^Audit Log/ })).toContainText(
    "0"
  )
  await expect(
    matrix.getByRole("row", { name: /^Visible assignments/ })
  ).toContainText("11")
  await expect(
    matrix.getByRole("link", {
      name: /Order Service has Java, position 3 of 4/,
    })
  ).toBeVisible()
  await expect(
    main
      .getByRole("region", { name: "Top co-assigned pairs" })
      .getByRole("row", { name: /Kotlin \+ Quarkus/ })
  ).toContainText("2")
  const totals = main.getByRole("region", { name: "Direct assignment totals" })
  await expect(totals.locator("dd")).toHaveText(["13", "14"])
  await shot(page, "05-usage-matrix")

  // Columns are chosen from a list that can be searched.
  await main.getByRole("button", { name: /Technologies: 8 selected/ }).click()
  await page
    .getByRole("searchbox", { name: "Search technologies to show as columns" })
    .fill("spring")
  await page.getByRole("checkbox", { name: /Spring Boot/ }).check()
  await page.keyboard.press("Escape")
  await expect(main.getByText(/9 of 18 technologies shown/)).toBeVisible()
  await expect(
    matrix.getByRole("row", { name: /^Visible assignments/ })
  ).toContainText("12")

  // Relationships are rows of their own; one between two systems stands under both, counted once.
  await main.getByRole("button", { name: "Clear filters" }).click()
  await main.getByRole("tab", { name: "Relationships" }).click()
  const lines = main.getByRole("table", {
    name: /Which relationship has which/,
  })
  await expect(
    lines.getByRole("row", { name: /^Shop API → Order Service/ })
  ).toBeVisible()
  await expect(
    lines.getByRole("rowheader", { name: /Warehouse System · 1 relationship/ })
  ).toBeVisible()
  await expect(
    main.getByText(
      /12 relationships · .* 3 relationships between two systems stand under both/
    )
  ).toBeVisible()
  await shot(page, "06-usage-relationships")
  await main.getByRole("tab", { name: "List" }).click()
  await expect(
    main.getByRole("row", {
      name: /Shop API → Order Service.*Protobuf.*3 of 3/,
    })
  ).toBeVisible()
})

test("the radar plots recommendations, follows edits and leaves the unclassified out", async ({
  page,
  request,
}) => {
  const { technologies } = await seedExample(request, WORKSPACE)
  await open(page, "?page=radar")
  const main = page.getByRole("main")
  const details = page.getByRole("dialog", { name: "Details" })
  const radar = main.getByRole("group", { name: "Technology radar" })
  const unclassified = main.getByRole("region", {
    name: "Unclassified technologies",
  })
  /** Which of the radar's blips is this technology's, counted from 0; -1 when it has none. */
  const blipOf = (name: string) =>
    radar.evaluate(
      (svg, id) =>
        [...svg.querySelectorAll(".blip")].findIndex(
          (blip) => blip.querySelector("a")?.href.baseVal === `#${id}`
        ),
      technologies[name]
    )
  /** Where a blip has come to rest: its distance from the centre, and the signs of x and y. */
  const place = async (name: string) => {
    const blip = radar.locator(".blip").nth(await blipOf(name))
    let last = ""
    await expect
      .poll(async () => {
        const now = (await blip.getAttribute("transform")) ?? ""
        const still = now === last
        last = now
        return still
      })
      .toBe(true)
    const [x, y] = last.match(/-?[\d.]+/g)!.map(Number)
    return { r: Math.hypot(x, y), right: x > 0, below: y > 0 }
  }

  // One blip per technology with a recommendation; the legend has the same ones.
  await expect(main.getByText("17 on the radar · 1 unclassified")).toBeVisible()
  await expect(radar.locator(".blip")).toHaveCount(17)
  await expect(unclassified.getByRole("button")).toHaveText(["LLM API"])
  expect(await blipOf("LLM API")).toBe(-1)
  // The radar has the page to itself: no pane beside it.
  await expect(
    page.getByRole("complementary", { name: "Details" })
  ).toHaveCount(0)
  // Hold is the outermost ring, Adopt the innermost; integration is bottom right, languages top left.
  const kafka = await place("Kafka")
  expect(kafka.r).toBeGreaterThan(310)
  expect(kafka.r).toBeLessThan(400)
  expect([kafka.right, kafka.below]).toEqual([true, true])
  const kotlin = await place("Kotlin")
  expect(kotlin.r).toBeLessThan(130)
  expect([kotlin.right, kotlin.below]).toEqual([false, false])
  const redis = await place("Redis")
  expect(redis.r).toBeGreaterThan(220)
  expect(redis.r).toBeLessThan(310)
  expect([redis.right, redis.below]).toEqual([true, false])
  await shot(page, "07-radar")

  // A line of the legend is the way by keyboard; it opens the technology over the radar.
  await radar.getByRole("link", { name: /^\d+\. Kafka$/ }).focus()
  await page.keyboard.press("Enter")
  await expect(details.getByLabel("Name")).toHaveValue("Kafka")
  await shot(page, "07-radar-selected")

  // A new recommendation moves the blip to its ring. The lifecycle stays what it was.
  await chooseOption(details.getByLabel("Radar recommendation"), "Adopt")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByText("Saved", { exact: true })).toBeVisible()
  await expect(details.getByLabel("Lifecycle")).toContainText("Active")
  await page.keyboard.press("Escape")
  await expect(details).toHaveCount(0)
  expect((await place("Kafka")).r).toBeLessThan(130)

  // Classifying one puts it on the radar; nothing does that on its own.
  await unclassified.getByRole("button", { name: "LLM API" }).click()
  await chooseOption(details.getByLabel("Radar recommendation"), "Assess")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByText("Saved", { exact: true })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(main.getByText("18 on the radar · 0 unclassified")).toBeVisible()
  // A blip is a link too.
  await radar
    .locator(".blip")
    .nth(await blipOf("Kotlin"))
    .click()
  await expect(details.getByLabel("Name")).toHaveValue("Kotlin")
  await page.keyboard.press("Escape")

  // The filters narrow what is drawn.
  await chooseOption(main.getByLabel("Filter by category"), "Language")
  await expect(radar.locator(".blip")).toHaveCount(4)
  await main.getByRole("button", { name: "Clear filters" }).click()
  // A system has the technologies its elements and its relationships' ends have.
  await chooseOption(main.getByLabel("Filter by system"), "Warehouse System")
  await expect(radar.locator(".blip")).toHaveCount(1)
  expect(await blipOf("Kafka")).toBe(0)
  await chooseOption(main.getByLabel("Filter by usage"), "Unused")
  await expect(
    main.getByText("No technology with a recommendation matches the filters.")
  ).toBeVisible()
})

test("a merge shows what it will change, then changes all of it", async ({
  page,
  request,
}) => {
  const { api, technologies, elements } = await seedExample(
    request,
    WORKSPACE,
    {
      merge: true,
    }
  )
  await open(page, `?technology=${technologies.PostgreSQL}&tab=overview`)
  const main = page.getByRole("main")
  await expect(
    main.locator("dl div").filter({ hasText: "Elements" }).locator("dd")
  ).toHaveText("1")
  await main.getByRole("button", { name: "Merge…" }).click()
  const dialog = page.getByRole("dialog", { name: "Merge technologies" })
  const confirm = dialog.getByRole("button", { name: "Merge technologies" })
  await expect(confirm).toBeDisabled()

  // The sources are chosen by hand; the figures are the design's for this variant.
  await dialog
    .getByRole("searchbox", { name: "Search technologies to merge" })
    .fill("postgres")
  await dialog.getByRole("checkbox", { name: /^Postgres\b(?!QL)/ }).check()
  await dialog.getByRole("checkbox", { name: /^PostgreSQL 16/ }).check()
  const impact = dialog.getByRole("region", { name: "Impact preview" })
  await expect(impact).toContainText(
    "3 source assignments · 2 distinct owners · 1 duplicate assignment removed"
  )
  await expect(impact).toContainText(
    "3 assignments of PostgreSQL after the merge · 2 source entries removed"
  )
  const radar = dialog.getByLabel("Radar of PostgreSQL after the merge")
  await radar.click()
  await expect(page.getByRole("option")).toHaveText([
    "Radar: keep target Adopt",
    "Radar: use Trial (from PostgreSQL 16)",
  ])
  await page.keyboard.press("Escape")
  await shot(page, "08-merge")

  // Nothing has changed yet.
  const names = async () =>
    (
      (await (await request.get(`${api}/technologies?size=200`)).json())
        .items as { name: string }[]
    ).map((t) => t.name)
  expect(await names()).toContain("Postgres")

  await confirm.click()
  await expect(dialog).toHaveCount(0)
  await expect(
    main.locator("dl div").filter({ hasText: "Elements" }).locator("dd")
  ).toHaveText("3")
  const after = await names()
  expect(after).toHaveLength(18)
  expect(after).not.toContain("Postgres")
  expect(after).not.toContain("PostgreSQL 16")
  const technologiesOf = async (element: string) =>
    (
      await (
        await request.get(`${api}/model/containers/${elements[element]}`)
      ).json()
    ).technology as string
  // One assignment where there were two, at the place of the first; the others keep their order.
  expect(await technologiesOf("Audit Log")).toBe("PostgreSQL")
  expect(await technologiesOf("Shop API")).toBe("Kotlin, Quarkus, PostgreSQL")
  // The target kept its own recommendation.
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("PostgreSQL")
  await main.getByRole("tab", { name: "Usage" }).click()
  await expect(
    main.getByRole("region", { name: "Element assignments" }).getByRole("row")
  ).toHaveCount(4)
})

test("a workspace without technologies says so on every page", async ({
  page,
  request,
}) => {
  expect(
    (
      await request.post("/api/workspaces", {
        data: { name: "Empty", key: WORKSPACE },
      })
    ).status()
  ).toBe(201)
  const main = page.getByRole("main")
  await open(page, "?page=overview")
  await expect(
    main.getByText("This workspace has no technologies yet.")
  ).toBeVisible()
  await open(page, "?page=radar")
  await expect(main.getByText(/so the radar is empty/)).toBeVisible()
  await open(page, "?page=usage")
  await expect(
    main.getByText("This workspace has no elements yet.")
  ).toBeVisible()
  await shot(page, "09-usage-empty")
})
