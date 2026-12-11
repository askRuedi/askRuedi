import { expect, test, type APIRequestContext } from "@playwright/test"

import { pickTechnology } from "./technology.ts"
import { chooseOption } from "./select.ts"

// A workspace of its own for each run: the test runs again and again on one server.
let WORKSPACE = ""
let API = ""
test.beforeEach(() => {
  WORKSPACE = `health-e2e-${crypto.randomUUID().slice(0, 8)}`
  API = `/api/workspaces/${WORKSPACE}`
})

test.use({ viewport: { width: 1600, height: 1000 } })

/** Creates something through REST and returns its id. */
async function post(
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>
): Promise<string> {
  const response = await request.post(`${API}${path}`, { data })
  expect(response.status(), `POST ${path}`).toBe(201)
  return (await response.json()).id
}

/**
 * A shop whose model falls short in four places, each a warning: a container without a
 * technology, a relationship without a description, a system without a description (which
 * nothing uses either: a suggestion), and an external system its container diagram could
 * show and does not.
 */
async function seed(request: APIRequestContext) {
  const created = await request.post("/api/workspaces", {
    data: { name: "Model health", key: WORKSPACE },
  })
  expect(created.status()).toBe(201)
  const customer = await post(request, "/model/people", {
    name: "Customer",
    description: "Buys things",
  })
  const shop = await post(request, "/model/software-systems", {
    name: "Online Shop",
    description: "Where customers place orders",
  })
  const orders = await post(request, "/model/containers", {
    name: "Order Service",
    description: "Takes orders",
    parent: shop,
    technology: "Kotlin",
  })
  const audit = await post(request, "/model/containers", {
    name: "Audit Log",
    description: "Keeps a record",
    parent: shop,
  })
  await post(request, "/model/relationships", {
    source: customer,
    target: orders,
    description: "Places orders",
  })
  const records = await post(request, "/model/relationships", {
    source: orders,
    target: audit,
  })
  const legacy = await post(request, "/model/software-systems", {
    name: "Legacy",
  })
  // The view holds what fits it today; what comes later is what it is missing.
  const view = await post(request, "/views", {
    kind: "container",
    scope: shop,
    name: "Shop: containers",
  })
  await request.post(`${API}/views/${view}/catch-up`, {
    data: { add: "accept" },
  })
  const mail = await uses(request, orders, "Mail")
  return { customer, shop, orders, audit, records, legacy, view, mail }
}

/** An external system the order service uses: it fits the shop's container diagram. */
async function uses(request: APIRequestContext, orders: string, name: string) {
  const system = await post(request, "/model/software-systems", {
    name,
    description: "Somebody else's",
    external: true,
  })
  await post(request, "/model/relationships", {
    source: orders,
    target: system,
    description: "Sends through",
  })
  return system
}

const figures = (warnings: number, suggestions: number) =>
  new RegExp(
    `Warnings\\s*${warnings}\\s*Suggestions\\s*${suggestions}\\s*Elements checked`
  )

test("findings are counted, narrowed, inspected and go when they are fixed", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const shortcut = page
    .getByRole("navigation", { name: "Across the workspace" })
    .getByRole("link", { name: /Model health/ })
  const result = main.getByLabel("Result of the check")
  const rows = main.getByRole("row")

  // The shortcut says how many warnings there are, and opens a page of its own.
  await page.goto(`/w/${WORKSPACE}/model`)
  await expect(shortcut).toContainText("4 warnings")
  await shortcut.click()
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Model health"
  )
  await expect(page).toHaveURL(/all=health$/)
  await expect(shortcut).toHaveAttribute("aria-current", "page")
  await expect(main.getByRole("tab")).toHaveCount(0)

  // The figures and the rows are those of the check the server made.
  const report = await (await request.get(`${API}/model/health`)).json()
  expect([report.warnings, report.suggestions]).toEqual([4, 1])
  await expect(result).toHaveText(figures(4, 1))
  await expect(result).toContainText(
    `Elements checked${report.elementsChecked}`
  )
  await expect(rows).toHaveCount(report.findings.length + 1)
  await expect(rows.nth(1)).toContainText("Warning")
  await expect(rows.last()).toContainText("Suggestion")
  await expect(rows.last()).toContainText("Unconnected element")
  await expect(main.getByText(/^5 findings · Checked at/)).toBeVisible()

  // Narrowing the table leaves the figures alone, and says how much is shown.
  await chooseOption(main.getByLabel("Filter by severity"), "Suggestions")
  await expect(main.getByText(/^1 of 5 findings shown/)).toBeVisible()
  await expect(result).toHaveText(figures(4, 1))
  await chooseOption(main.getByLabel("Filter by rule"), "Missing technology")
  await expect(main.getByText("No finding matches")).toBeVisible()
  await main.getByRole("button", { name: "Clear filters" }).click()
  const search = main.getByRole("searchbox", { name: "Search findings" })
  await search.fill("audit")
  await expect(main.getByText(/^2 of 5 findings shown/)).toBeVisible()
  await search.fill("zzz")
  await main.getByRole("button", { name: "Show all" }).click()
  await expect(rows).toHaveCount(6)

  // A finding is read in the details; the page stays.
  await main.getByRole("link", { name: "Missing technology" }).click()
  const finding = details.getByRole("article", { name: "Validation finding" })
  await expect(finding).toContainText("Online Shop / Audit Log")
  await expect(finding).toContainText("has no technology")
  await expect(finding).toContainText("not an error")
  await expect(finding.getByRole("textbox")).toHaveCount(0)
  await expect(page).toHaveURL(/all=health&finding=missing_technology/)
  await expect(main.getByText(/· 1 selected ·/)).toBeVisible()

  // Its action leads to the element; fixing it there takes the finding away everywhere.
  await finding.getByRole("link", { name: "Open element" }).click()
  await expect(page).toHaveURL(new RegExp(`scope=${ids.audit}`))
  await expect(shortcut).toBeVisible()
  await pickTechnology(details, "PostgreSQL")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(shortcut).toContainText("3 warnings")

  // Back at the finding that was selected: it is gone, and says so.
  await page.goBack()
  await expect(details).toContainText("no longer reported")
  await expect(result).toHaveText(figures(3, 1))
  await expect(rows).toHaveCount(5)
  await details.getByRole("link", { name: "Show all findings" }).click()
  await expect(page).toHaveURL(/all=health$/)

  // A finding about a relationship leads to the relationship.
  await main
    .getByRole("link", { name: "Missing relationship description" })
    .click()
  await expect(finding).toContainText("Order Service → Audit Log")
  await finding.getByRole("link", { name: "Open relationship" }).click()
  await expect(page).toHaveURL(
    new RegExp(`all=relationships&relationship=${ids.records}`)
  )
  await details.getByLabel("Description").fill("Records every change")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(shortcut).toContainText("2 warnings")

  // Leaving a form with unsaved changes for the health page asks first.
  await details.getByLabel("Description").fill("Something else")
  await shortcut.click()
  const ask = page.getByRole("alertdialog")
  await expect(ask).toContainText("Discard unsaved changes?")
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(result).toHaveText(figures(2, 1))
})

test("an element a view does not show is advice: adding it or dismissing it resolves it", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const finding = details.getByRole("article", { name: "Validation finding" })
  const missing = main.getByRole("link", { name: "Element missing from view" })
  const notice = page.getByRole("status", { name: "Notice" })
  const picker = page.getByRole("complementary", { name: "Add element" })

  await page.goto(`/w/${WORKSPACE}/model?all=health`)
  await expect(
    main.getByRole("row", { name: /Element missing/ })
  ).toContainText("Shop: containers")
  await missing.click()
  await expect(finding).toContainText("Warning")
  await expect(finding).toContainText("View coverage")
  await expect(finding).toContainText("Leaving it off on purpose is valid")
  await expect(
    finding.getByRole("link", { name: "Shop: containers" })
  ).toBeVisible()

  // The action opens the view, whose own notice adds the element.
  await finding.getByRole("link", { name: "Open affected view" }).click()
  await expect(page).toHaveURL(new RegExp(`/views\\?view=${ids.view}`))
  // The view opens to be read: the notice, which could change it, shows once it is edited.
  await expect(notice).toHaveCount(0)
  await page.getByRole("button", { name: "Edit", exact: true }).click()
  await expect(notice).toContainText("1 element not shown")
  await notice.getByRole("button", { name: "Review" }).click()
  await picker.getByRole("button", { name: "Add Mail" }).click()
  await expect(notice).toHaveCount(0)
  await page.goBack()
  await expect(details).toContainText("no longer reported")
  await expect(missing).toHaveCount(0)

  // Another one arrives from outside; a recheck finds it, and dismissing it on the view is respected.
  await uses(request, ids.orders, "Parcel Carrier")
  await main.getByRole("button", { name: "Recheck model" }).click()
  await missing.click()
  await expect(finding).toContainText("Parcel Carrier")
  await finding.getByRole("link", { name: "Open affected view" }).click()
  await page.getByRole("button", { name: "Edit", exact: true }).click()
  await notice.getByRole("button", { name: "Review" }).click()
  await expect(picker).toContainText("Parcel Carrier")
  await picker.getByRole("button", { name: "Don’t suggest again" }).click()
  await expect(notice).toHaveCount(0)
  await page.goBack()
  await expect(missing).toHaveCount(0)
})

test("a failed check is not a clean one, and what was deleted since is said to be stale", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const shortcut = page
    .getByRole("navigation", { name: "Across the workspace" })
    .getByRole("link", { name: /Model health/ })
  const result = main.getByLabel("Result of the check")
  const recheck = main.getByRole("button", { name: "Recheck model" })
  const health = `**${API}/model/health`
  const before = await (await request.get(`${API}/model/health`)).json()

  // The check fails: no figures, no count, and no word of a healthy model.
  await page.route(health, (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/problem+json",
      body: JSON.stringify({ status: 500, code: "internal", detail: "Down" }),
    })
  )
  await page.goto(`/w/${WORKSPACE}/model?all=health`)
  await expect(main.getByRole("alert")).toContainText(
    "The model could not be checked"
  )
  await expect(main.getByRole("alert")).toContainText("Nothing is known")
  await expect(result).toContainText("Warnings—")
  await expect(main.getByText("No findings")).toHaveCount(0)
  await expect(shortcut).not.toContainText("warning")

  // Once it answers again, a recheck shows it.
  await page.unroute(health)
  await recheck.click()
  await expect(main.getByRole("alert")).toHaveCount(0)
  await expect(result).toHaveText(figures(4, 1))
  await expect(shortcut).toContainText("4 warnings")

  // The element of the selected finding is deleted elsewhere; the check has not run since.
  await main.getByRole("link", { name: "Missing description" }).click()
  await expect(details).toContainText("The software system Legacy")
  await page.route(health, (route) => route.fulfill({ json: before }))
  const gone = await request.delete(
    `${API}/model/software-systems/${ids.legacy}`
  )
  expect(gone.status()).toBe(204)
  await recheck.click()
  await expect(details).toContainText("no longer in the model")
  await expect(
    main.getByRole("row", { name: /Missing description/ })
  ).toContainText("No longer in the model")
  await expect(details.getByRole("link", { name: "Open element" })).toHaveCount(
    0
  )

  // The next check that runs drops the finding and its selection says so.
  await page.unroute(health)
  await details.getByRole("button", { name: "Recheck model" }).click()
  await expect(details).toContainText("no longer reported")
  await expect(result).toHaveText(figures(3, 0))
})

test("an empty workspace is checked and has nothing to report", async ({
  page,
  request,
}) => {
  await seed(request)
  const other = `${WORKSPACE}-b`
  const created = await request.post("/api/workspaces", {
    data: { name: "Nothing yet", key: other },
  })
  expect(created.status()).toBe(201)
  const main = page.getByRole("main")

  // Nothing of the first workspace shows in the second.
  await page.goto(`/w/${other}/model?all=health`)
  await expect(main.getByText("No findings: 0 elements checked")).toBeVisible()
  await expect(main.getByLabel("Result of the check")).toHaveText(
    /Warnings\s*0\s*Suggestions\s*0\s*Elements checked\s*0/
  )
  await expect(main.getByRole("table")).toHaveCount(0)
  await expect(
    page
      .getByRole("navigation", { name: "Across the workspace" })
      .getByRole("link", { name: /Model health/ })
  ).not.toContainText("warning")

  // An address that names a finding of another workspace finds nothing.
  await page.goto(`/w/${other}/model?all=health&finding=unconnected_element:x`)
  await expect(
    page.getByRole("complementary", { name: "Details" })
  ).toContainText("no longer reported")
})
