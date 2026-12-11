import { expect, test, type APIRequestContext } from "@playwright/test"

import { pickTechnology } from "./technology.ts"
import { chooseOption } from "./select.ts"

// A workspace of its own for each run: the test runs again and again on one server.
let WORKSPACE = ""
let API = ""
test.beforeEach(() => {
  WORKSPACE = `explorer-e2e-${crypto.randomUUID().slice(0, 8)}`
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
 * Seven elements of all four kinds, and three relationships: one from a person, one inside
 * the shop and one that leaves it for an external system.
 */
async function seed(request: APIRequestContext) {
  const created = await request.post("/api/workspaces", {
    data: { name: "Model explorer", key: WORKSPACE },
  })
  expect(created.status()).toBe(201)
  const customer = await post(request, "/model/people", { name: "Customer" })
  const shop = await post(request, "/model/software-systems", {
    name: "Online Shop",
    description: "Where customers place orders",
  })
  const desk = await post(request, "/model/software-systems", {
    name: "Support Desk",
  })
  const provider = await post(request, "/model/software-systems", {
    name: "Payment Provider",
    external: true,
  })
  const orders = await post(request, "/model/containers", {
    name: "Order Service",
    parent: shop,
    technology: "Kotlin",
    containerType: "service",
  })
  const audit = await post(request, "/model/containers", {
    name: "Audit Log",
    parent: shop,
    containerType: "database",
  })
  const processor = await post(request, "/model/components", {
    name: "Order Processor",
    parent: orders,
    technology: "Kotlin",
    description: "Checks an order before it is paid",
  })
  const places = await post(request, "/model/relationships", {
    source: customer,
    target: orders,
    description: "Places orders",
  })
  const records = await post(request, "/model/relationships", {
    source: orders,
    target: audit,
    description: "Records every change",
    technology: "JDBC",
  })
  const pays = await post(request, "/model/relationships", {
    source: processor,
    target: provider,
    description: "Takes the payment",
    technology: "HTTPS",
  })
  return {
    customer,
    shop,
    desk,
    provider,
    orders,
    audit,
    processor,
    places,
    records,
    pays,
  }
}

test("all elements are listed, filtered, inspected, opened and added to", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const heading = main.getByRole("heading", { level: 1 })
  const shortcuts = page.getByRole("navigation", {
    name: "Across the workspace",
  })
  const row = (name: RegExp) => main.getByRole("row", { name })

  // The shortcut opens a page of its own: no tabs, every kind, where each element sits.
  await page.goto(`/w/${WORKSPACE}/model`)
  await shortcuts.getByRole("link", { name: "All elements" }).click()
  await expect(heading).toHaveText("All elements")
  await expect(page).toHaveURL(/all=elements/)
  await expect(
    shortcuts.getByRole("link", { name: "All elements" })
  ).toHaveAttribute("aria-current", "page")
  await expect(main.getByRole("tab")).toHaveCount(0)
  await expect(shortcuts.getByRole("link")).toHaveCount(3)
  await expect(main.getByText("7 elements", { exact: true })).toBeVisible()
  await expect(row(/Order Processor/)).toContainText(
    "Online Shop / Order Service"
  )
  await expect(row(/Order Processor/)).toContainText("Component")
  await expect(row(/Payment Provider/)).toContainText("External")
  await expect(row(/^Order Service/)).toContainText("Service")

  // Filters combine, the count follows, and they are cleared in one go.
  await chooseOption(main.getByLabel("Filter by kind"), "Containers")
  await expect(main.getByText("2 of 7 elements")).toBeVisible()
  await chooseOption(main.getByLabel("Filter by technology"), "Kotlin")
  await expect(main.getByText("1 of 7 elements")).toBeVisible()
  await expect(row(/^Order Service/)).toBeVisible()
  await main.getByRole("button", { name: "Clear filters" }).click()
  await expect(main.getByText("7 elements", { exact: true })).toBeVisible()

  // By parent, searched for by its path; by external; by a search over path and description.
  await main.getByRole("combobox", { name: "Filter by parent" }).click()
  await page.locator("[cmdk-input]").last().fill("order serv")
  await page
    .getByRole("option", { name: "Online Shop / Order Service" })
    .last()
    .click()
  await expect(main.getByText("1 of 7 elements")).toBeVisible()
  await expect(row(/Order Processor/)).toBeVisible()
  await main.getByRole("button", { name: "Clear filters" }).click()
  await chooseOption(
    main.getByLabel("Filter by internal or external"),
    "External"
  )
  await expect(main.getByText("1 of 7 elements")).toBeVisible()
  await expect(row(/Payment Provider/)).toBeVisible()
  await main.getByRole("button", { name: "Clear filters" }).click()
  const search = main.getByRole("searchbox", { name: "Search elements" })
  await search.fill("before it is paid")
  await expect(main.getByText("1 of 7 elements")).toBeVisible()
  await search.fill("online shop / order service")
  await expect(row(/Order Processor/)).toBeVisible()
  await search.fill("zzz")
  await main.getByRole("button", { name: "Show all" }).click()

  // Sorting by a column, both ways.
  const first = main.getByRole("row").nth(1)
  await main.getByRole("button", { name: "Name" }).click()
  await expect(first).toContainText("Audit Log")
  await main.getByRole("button", { name: "Name" }).click()
  await expect(first).toContainText("Support Desk")
  await main.getByRole("button", { name: "Name" }).click()

  // A row is inspected in place: the list stays, the shared form opens, an edit shows.
  await chooseOption(main.getByLabel("Filter by kind"), "Containers")
  await main.getByRole("link", { name: "Order Service", exact: true }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Order Service")
  await expect(heading).toHaveText("All elements")
  await expect(page).toHaveURL(new RegExp(`all=elements&element=${ids.orders}`))
  await expect(main.getByText("2 of 7 elements · 1 selected")).toBeVisible()
  // It has Kotlin already; Quarkus is new to the catalogue and goes after it.
  await pickTechnology(details, "Quarkus")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(row(/^Order Service/)).toContainText("Quarkus")

  // Unsaved changes are protected here as everywhere.
  await details.getByLabel("Name").fill("Order Engine")
  await main.getByRole("link", { name: "Audit Log", exact: true }).click()
  const ask = page.getByRole("alertdialog")
  await expect(ask).toContainText("Discard unsaved changes?")
  await ask.getByRole("button", { name: "Keep editing" }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Order Engine")
  await details.getByLabel("Name").fill("Order Service")

  // Opening drills into the element's own scope; going back restores list, filter and selection.
  await details.getByRole("link", { name: "Open Order Service" }).click()
  await expect(heading).toHaveText("Order Service")
  await expect(page).toHaveURL(new RegExp(`scope=${ids.orders}`))
  await expect(main.getByRole("tab").first()).toHaveText("Overview")
  await page.goBack()
  await expect(heading).toHaveText("All elements")
  await expect(main.getByLabel("Filter by kind")).toContainText("Containers")
  await expect(main.getByText("2 of 7 elements · 1 selected")).toBeVisible()
  await main.getByRole("link", { name: "Open Audit Log" }).click()
  await expect(heading).toHaveText("Audit Log")
  await page.goBack()

  // A reload keeps the place and the selection.
  await page.reload()
  await expect(heading).toHaveText("All elements")
  await expect(details.getByLabel("Name")).toHaveValue("Order Service")
  await main.getByRole("button", { name: "Clear filters" }).click()

  // A new element needs a kind and, for a container, a parent; it then stands in the list.
  await main.getByRole("button", { name: "Add element" }).click()
  await page.getByRole("menuitem", { name: "Add container" }).click()
  await expect(page).toHaveURL(/all=elements&new=container/)
  await details.getByLabel("Name").fill("Event Bus")
  await expect(details.getByRole("button", { name: "Save" })).toBeDisabled()
  await chooseOption(details.getByLabel("Parent"), "Online Shop")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(row(/Event Bus/)).toContainText("Online Shop")
  await expect(heading).toHaveText("All elements")
  await expect(main.getByText("8 elements · 1 selected")).toBeVisible()

  // A name that is taken is refused by the server, visibly, and nothing is added.
  await main.getByRole("button", { name: "Add element" }).click()
  await page.getByRole("menuitem", { name: "Add internal system" }).click()
  await details.getByLabel("Name").fill("Support Desk")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert").first()).toBeVisible()
  await details.getByRole("button", { name: "Cancel" }).click()
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(main.getByText("8 elements", { exact: true })).toBeVisible()

  // Deleting from the list says what goes with it, and the list stays.
  await main.getByRole("link", { name: "Event Bus", exact: true }).click()
  await details.getByRole("button", { name: "Delete" }).click()
  await ask.getByRole("button", { name: "Delete" }).click()
  await expect(row(/Event Bus/)).toHaveCount(0)
  await expect(heading).toHaveText("All elements")
  await expect(main.getByText("7 elements", { exact: true })).toBeVisible()
})

test("all relationships are listed once, filtered by their ends, edited and added to", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const heading = main.getByRole("heading", { level: 1 })
  const row = (name: RegExp) => main.getByRole("row", { name })
  const pick = async (filter: string, search: string, option: string) => {
    await main.getByRole("combobox", { name: filter }).click()
    await page.locator("[cmdk-input]").last().fill(search)
    await page.getByRole("option", { name: option, exact: true }).last().click()
  }

  await page.goto(`/w/${WORKSPACE}/model`)
  await page
    .getByRole("navigation", { name: "Across the workspace" })
    .getByRole("link", { name: "All relationships" })
    .click()
  await expect(heading).toHaveText("All relationships")
  await expect(main.getByRole("tab")).toHaveCount(0)
  await expect(main.getByLabel("Filter by direction")).toHaveCount(0)

  // Every relationship once, the one that leaves the shop included.
  await expect(main.getByText("3 relationships", { exact: true })).toBeVisible()
  await expect(main.getByRole("row")).toHaveCount(4)
  await expect(row(/Takes the payment/)).toContainText("Payment Provider")

  // A source stands for everything inside it; target and technology narrow further.
  await pick("Filter by source", "online", "Online Shop")
  await expect(main.getByText("2 of 3 relationships")).toBeVisible()
  await expect(row(/Places orders/)).toHaveCount(0)
  await pick("Filter by target", "payment", "Payment Provider")
  await expect(main.getByText("1 of 3 relationships")).toBeVisible()
  await expect(row(/Takes the payment/)).toBeVisible()
  await chooseOption(main.getByLabel("Filter by technology"), "JDBC")
  await expect(main.getByText("No relationship matches")).toBeVisible()
  await chooseOption(main.getByLabel("Filter by technology"), "HTTPS")
  await expect(row(/Takes the payment/)).toBeVisible()
  await main.getByRole("button", { name: "Clear filters" }).click()
  await expect(main.getByText("3 relationships", { exact: true })).toBeVisible()

  // The search goes over both ends and the description.
  const search = main.getByRole("searchbox", { name: "Search relationships" })
  await search.fill("audit")
  await expect(main.getByText("1 of 3 relationships")).toBeVisible()
  await search.fill("customer")
  await expect(row(/Places orders/)).toBeVisible()
  await search.fill("")

  // A row opens the one relationship form; the list stays, and an edit shows in it.
  await pick("Filter by source", "online", "Online Shop")
  await row(/Records every change/).click()
  await expect(page).toHaveURL(
    new RegExp(`all=relationships&relationship=${ids.records}`)
  )
  await expect(heading).toHaveText("All relationships")
  await expect(
    details.getByRole("combobox", { name: /^Source/ })
  ).toContainText("Online Shop / Order Service")
  await details.getByLabel("Description").fill("Records each change")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(row(/Records each change/)).toBeVisible()
  await expect(
    main.getByText("2 of 3 relationships · 1 selected")
  ).toBeVisible()

  // An end leads to that element's scope; going back restores list, filter and selection.
  await details.getByRole("link", { name: "Open Audit Log" }).click()
  await expect(heading).toHaveText("Audit Log")
  await page.goBack()
  await expect(heading).toHaveText("All relationships")
  await expect(
    main.getByText("2 of 3 relationships · 1 selected")
  ).toBeVisible()
  await expect(details.getByLabel("Description")).toHaveValue(
    "Records each change"
  )
  await main.getByRole("button", { name: "Clear filters" }).click()

  // A new relationship starts with no source; both ends are searched for.
  await main.getByRole("link", { name: "Add relationship" }).click()
  const source = details.getByRole("combobox", { name: /^Source/ })
  await expect(source).toContainText("Choose…")
  await expect(details.getByRole("button", { name: "Save" })).toBeDisabled()
  await source.click()
  await page.locator("[cmdk-input]").last().fill("support")
  await page
    .getByRole("option", { name: "Support Desk", exact: true })
    .last()
    .click()
  await details.getByRole("combobox", { name: /^Target/ }).click()
  await page.locator("[cmdk-input]").last().fill("online shop")
  await page
    .getByRole("option", { name: "Online Shop", exact: true })
    .last()
    .click()
  await details.getByLabel("Description").fill("Looks up orders")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(row(/Looks up orders/)).toBeVisible()
  await expect(main.getByText("4 relationships · 1 selected")).toBeVisible()
  await expect(heading).toHaveText("All relationships")

  // The same relationship again is refused by the server; nothing is duplicated.
  await main.getByRole("link", { name: "Add relationship" }).click()
  await source.click()
  await page
    .getByRole("option", { name: "Support Desk", exact: true })
    .last()
    .click()
  await details.getByRole("combobox", { name: /^Target/ }).click()
  await page
    .getByRole("option", { name: "Online Shop", exact: true })
    .last()
    .click()
  await details.getByLabel("Description").fill("Looks up orders")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert").first()).toContainText("already")
  await details.getByRole("button", { name: "Cancel" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Discard changes" })
    .click()
  await expect(main.getByText("4 relationships", { exact: true })).toBeVisible()

  // Deleting leaves the list where it was, one row shorter.
  await row(/Looks up orders/).click()
  await details.getByRole("button", { name: "Delete" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click()
  await expect(row(/Looks up orders/)).toHaveCount(0)
  await expect(main.getByText("3 relationships", { exact: true })).toBeVisible()
  const left = await (await request.get(`${API}/model`)).json()
  expect(left.relationships).toHaveLength(3)
})

test("the lists stay honest: empty, missing, another workspace, and the editor beside them", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const heading = main.getByRole("heading", { level: 1 })

  // Something that is not in this workspace is said to be missing; the list is still there.
  await page.goto(`/w/${WORKSPACE}/model?all=elements&element=no-such-id`)
  await expect(heading).toHaveText("All elements")
  await expect(details).toContainText("not in the workspace")
  await expect(main.getByText("7 elements", { exact: true })).toBeVisible()

  // An element of this workspace is not reachable through another one.
  const other = `${WORKSPACE}-b`
  const made = await request.post("/api/workspaces", {
    data: { name: "Another", key: other },
  })
  expect(made.status()).toBe(201)
  await page.goto(`/w/${other}/model?all=elements&element=${ids.orders}`)
  await expect(
    main.getByText("This workspace has no elements yet.")
  ).toBeVisible()
  await expect(details).toContainText("not in the workspace")
  await page.goto(`/w/${other}/model?all=relationships`)
  await expect(
    main.getByText("This workspace has no relationships yet.")
  ).toBeVisible()

  // An address that names a scope is about that scope, whatever else it says.
  await page.goto(`/w/${WORKSPACE}/model?all=elements&scope=${ids.shop}`)
  await expect(heading).toHaveText("Online Shop")
  await expect(main.getByRole("tab").first()).toHaveText("Overview")

  // The tree beside a list still sets a scope, and its tabs work as before.
  await page.goto(`/w/${WORKSPACE}/model?all=relationships`)
  await page
    .getByRole("navigation", { name: "Elements" })
    .getByRole("link", { name: /^Online Shop/ })
    .click()
  await expect(heading).toHaveText("Online Shop")
  await main.getByRole("tab", { name: /^Elements/ }).click()
  await expect(main.getByText("2 containers")).toBeVisible()
  await expect(main.getByLabel("Filter by type")).toBeVisible()
  await expect(main.getByLabel("Filter by kind")).toHaveCount(0)
  await main.getByRole("tab", { name: /^Relationships/ }).click()
  await expect(main.getByLabel("Filter by direction")).toBeVisible()
  await expect(main.getByLabel("Filter by source")).toHaveCount(0)

  // The keyboard reaches the shortcuts and the rows.
  await page.goto(`/w/${WORKSPACE}/model?all=elements`)
  await main.getByRole("link", { name: "Audit Log", exact: true }).focus()
  await page.keyboard.press("Enter")
  await expect(details.getByLabel("Name")).toHaveValue("Audit Log")

  // On a narrow screen the list is still usable.
  await page.setViewportSize({ width: 600, height: 900 })
  await expect(heading).toHaveText("All elements")
  await expect(main.getByRole("row", { name: /Audit Log/ })).toBeVisible()
})

test("a deployment element is added from the list, into an environment chosen in its form", async ({
  page,
  request,
}) => {
  await seed(request)
  await post(request, "/model/deployment-environments", { name: "Production" })
  await post(request, "/model/deployment-environments", { name: "Staging" })
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const save = details.getByRole("button", { name: "Save" })
  const add = async (kind: string) => {
    await main.getByRole("button", { name: "Add element" }).click()
    await page
      .getByRole("menuitem", { name: `Add ${kind}`, exact: true })
      .click()
  }

  // A node needs its environment before it can be saved; none is a valid parent.
  await page.goto(`/w/${WORKSPACE}/model?all=elements`)
  await add("deployment node")
  await details.getByLabel("Name").fill("Cloud Region")
  await expect(save).toBeDisabled()
  await chooseOption(details.getByLabel("Environment"), "Production")
  await save.click()
  const node = main.getByRole("row", { name: /Cloud Region/ })
  await expect(node).toContainText("Deployment node")
  await expect(node).toContainText("Production")
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "All elements"
  )

  // What sits inside a node is offered the nodes of the chosen environment only.
  await add("infrastructure node")
  await details.getByLabel("Name").fill("Load Balancer")
  await chooseOption(details.getByLabel("Environment"), "Staging")
  // Staging has no node yet: the parent has nothing to offer.
  await expect(details.getByLabel("Parent")).toContainText("Choose…")
  const parent = details.getByLabel("Parent")
  await parent.click()
  await expect(parent).toHaveAttribute("aria-expanded", "true")
  await expect(page.getByRole("option")).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(parent).toHaveAttribute("aria-expanded", "false")
  await expect(save).toBeDisabled()
  await chooseOption(details.getByLabel("Environment"), "Production")
  await chooseOption(details.getByLabel("Parent"), "Production / Cloud Region")
  await save.click()
  await expect(main.getByRole("row", { name: /Load Balancer/ })).toContainText(
    "Production / Cloud Region"
  )
  await expect(main.getByText("9 elements · 1 selected")).toBeVisible()
})
