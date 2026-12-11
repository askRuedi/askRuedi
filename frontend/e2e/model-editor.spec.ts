import { expect, test, type APIRequestContext } from "@playwright/test"

import { pickTechnology } from "./technology.ts"
import { chooseOption } from "./select.ts"

// A workspace of its own for each run: the test runs again and again on one server.
let WORKSPACE = ""
let API = ""
test.beforeEach(() => {
  WORKSPACE = `editor-e2e-${crypto.randomUUID().slice(0, 8)}`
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

/** A shop with two containers, a second system, a person, and a container view of the shop. */
async function seed(request: APIRequestContext) {
  const created = await request.post("/api/workspaces", {
    data: { name: "Model editor", key: WORKSPACE },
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
  await post(request, "/model/relationships", {
    source: customer,
    target: orders,
    description: "Places orders",
  })
  const view = await post(request, "/views", {
    kind: "container",
    scope: shop,
    name: "Online Shop: containers",
  })
  return { customer, shop, desk, orders, audit, view }
}

test("a system is edited through its scope, tabs and details", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const cards = async () =>
    (await (await request.get(`${API}/views/${ids.view}`)).json()).elements
  const placed = await cards()

  await page.goto(`/w/${WORKSPACE}/model`)
  const tree = page.getByRole("navigation", { name: "Elements" })
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const heading = main.getByRole("heading", { level: 1 })

  // The tree sets the scope: its overview first, and the system in the details.
  await tree.getByRole("link", { name: /^Online Shop/ }).click()
  await expect(heading).toHaveText("Online Shop")
  await expect(main.getByRole("tab", { selected: true })).toHaveText("Overview")
  await expect(main.getByRole("tab").first()).toHaveText("Overview")
  await expect(details.getByLabel("Name")).toHaveValue("Online Shop")

  // Its direct containers are a tab away.
  await main.getByRole("tab", { name: /^Elements/ }).click()
  await expect(main.getByRole("tab", { selected: true })).toHaveText(
    "Elements (2)"
  )

  // A row is inspected without leaving the scope.
  await main.getByRole("link", { name: "Order Service", exact: true }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Order Service")
  await expect(heading).toHaveText("Online Shop")
  await expect(page).toHaveURL(new RegExp(`scope=${ids.shop}`))
  await expect(main.getByText("2 containers · 1 selected")).toBeVisible()

  // The search and the type filter narrow the table; nothing matching says so.
  await main.getByRole("searchbox", { name: "Search containers" }).fill("audit")
  await expect(main.getByRole("row", { name: /Order Service/ })).toHaveCount(0)
  await main.getByRole("searchbox", { name: "Search containers" }).fill("zzz")
  await main.getByRole("button", { name: "Show all" }).click()
  await chooseOption(main.getByLabel("Filter by type"), "Database")
  await expect(main.getByRole("row", { name: /Audit Log/ })).toBeVisible()
  await expect(main.getByRole("row", { name: /Order Service/ })).toHaveCount(0)
  await chooseOption(main.getByLabel("Filter by type"), "All types")

  // An edit is saved and shows in the table; the view keeps every card where it was.
  // It has Kotlin already; Quarkus is new to the catalogue and goes after it.
  await pickTechnology(details, "Quarkus")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(main.getByRole("row", { name: /Order Service/ })).toContainText(
    "Quarkus"
  )
  expect(await cards()).toEqual(placed)

  // Leaving unsaved changes asks first: staying keeps them, discarding leaves.
  await details.getByLabel("Name").fill("Order Engine")
  await main.getByRole("tab", { name: "Overview" }).click()
  const ask = page.getByRole("alertdialog")
  await expect(ask).toContainText("Discard unsaved changes?")
  await ask.getByRole("button", { name: "Keep editing" }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Order Engine")
  await main.getByRole("tab", { name: "Overview" }).click()
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(main.getByRole("tab", { selected: true })).toHaveText("Overview")

  // The overview counts from the model, and the details are back on the scope.
  await expect(details.getByLabel("Name")).toHaveValue("Online Shop")
  await expect(main.getByText("Direct containers")).toBeVisible()
  await expect(main.getByText("Scoped views")).toBeVisible()
  await main.getByRole("link", { name: /Edit in details/ }).click()
  await expect(details.getByLabel("Name")).toBeFocused()

  // A refused save says why and keeps what was typed.
  await details.getByLabel("Name").fill("Support Desk")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert").first()).toBeVisible()
  await expect(details.getByLabel("Name")).toHaveValue("Support Desk")
  await details.getByLabel("Name").fill("Online Shop")

  // A new container starts in the scope and appears in its table. The view does not take
  // it by itself: it reports it as fitting, and Model's Views tab says so.
  await main.getByRole("tab", { name: /^Elements/ }).click()
  await main.getByRole("link", { name: "Add container" }).click()
  await details.getByLabel("Name").fill("Event Bus")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(main.getByRole("row", { name: /Event Bus/ })).toBeVisible()
  await expect(main.getByRole("tab", { selected: true })).toHaveText(
    "Elements (3)"
  )
  expect(await cards()).toEqual(placed)
  await page.reload()
  await expect(main.getByRole("row", { name: /Event Bus/ })).toBeVisible()
})

test("relationships are made, found from both ends and deleted", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.orders}`)

  // A scope opens on its overview; its relationships are a tab away.
  await expect(main.getByRole("tab", { selected: true })).toHaveText("Overview")
  await main.getByRole("tab", { name: /^Relationships/ }).click()
  await expect(main.getByRole("row", { name: /Places orders/ })).toBeVisible()

  // A new relationship starts at the scope; the target is searched for.
  await main.getByRole("link", { name: "Add relationship" }).click()
  await expect(
    details.getByRole("combobox", { name: /^Source/ })
  ).toContainText("Online Shop / Order Service")
  await details.getByRole("combobox", { name: /^Target/ }).click()
  await page.getByPlaceholder("Search elements…").fill("audit")
  await expect(page.locator("[cmdk-item]")).toHaveCount(1)
  await page.getByRole("option", { name: "Online Shop / Audit Log" }).click()
  await details.getByLabel("Description").fill("Records every change")
  await pickTechnology(details, "JDBC")
  await details.getByRole("button", { name: "Save" }).click()
  const row = main.getByRole("row", { name: /Records every change/ })
  await expect(row).toContainText("JDBC")
  await expect(main.getByText("2 relationships · 1 selected")).toBeVisible()

  // The same relationship again is refused, visibly, and what was typed stays.
  await main.getByRole("link", { name: "Add relationship" }).click()
  await details.getByRole("combobox", { name: /^Target/ }).click()
  await page.getByRole("option", { name: "Online Shop / Audit Log" }).click()
  await details.getByLabel("Description").fill("Records every change")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert").first()).toContainText("already")
  await expect(details.getByLabel("Description")).toHaveValue(
    "Records every change"
  )
  await details.getByRole("button", { name: "Cancel" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Discard changes" })
    .click()

  // Filters: by direction and by technology, together with the search.
  await chooseOption(main.getByLabel("Filter by direction"), "Incoming")
  await expect(row).toHaveCount(0)
  await expect(main.getByRole("row", { name: /Places orders/ })).toBeVisible()
  await chooseOption(main.getByLabel("Filter by direction"), "All directions")
  await chooseOption(main.getByLabel("Filter by technology"), "JDBC")
  await expect(main.getByRole("row", { name: /Places orders/ })).toHaveCount(0)
  await chooseOption(
    main.getByLabel("Filter by technology"),
    "All technologies"
  )

  // The other end has it as incoming; its details lead back to both ends.
  await row.click()
  await details.getByRole("link", { name: "Open Audit Log" }).click()
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Audit Log")
  await main.getByRole("tab", { name: "Relationships (1)" }).click()
  await expect(row).toBeVisible()

  // The system has none of its own; with its descendants it has both, the inner one once.
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.shop}&tab=relationships`)
  await expect(main.getByText("has no relationships of its own")).toBeVisible()
  await main.getByRole("checkbox", { name: "Include descendants" }).click()
  await expect(
    main.getByText("Scope: Online Shop and everything")
  ).toBeVisible()
  await expect(row).toHaveCount(1)
  await expect(main.getByText("2 relationships")).toBeVisible()
  await chooseOption(main.getByLabel("Filter by direction"), "Internal")
  await expect(row).toBeVisible()
  await expect(main.getByRole("row", { name: /Places orders/ })).toHaveCount(0)

  // Deleting it asks, then clears the selection and both ends.
  await row.click()
  await details.getByRole("button", { name: "Delete" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click()
  await expect(row).toHaveCount(0)
  await expect(details.getByLabel("Name")).toHaveValue("Online Shop")
  const model = await (await request.get(`${API}/model`)).json()
  expect(model.relationships).toHaveLength(1)
})

test("Model and Views lead to each other, and moves and deletes say what they do", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const tree = page.getByRole("navigation", { name: "Elements" })
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const heading = main.getByRole("heading", { level: 1 })

  // The Views tab tells the view about the system from the others, and opens it.
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.shop}&tab=views`)
  const scoped = main.getByRole("region", { name: "Scoped to Online Shop" })
  await expect(scoped.getByRole("listitem")).toContainText(
    "Online Shop: containers"
  )
  await expect(main.getByRole("region", { name: /^Other views/ })).toHaveCount(
    0
  )
  await expect(main.getByText("1 view · 1 scoped · 0 containing")).toBeVisible()
  await scoped
    .getByRole("link", { name: "Open Online Shop: containers" })
    .click()
  await expect(page).toHaveURL(new RegExp(`/views\\?view=${ids.view}$`))

  // From a card on the view back to Model: the element, where it sits, with its details.
  await page.goto(
    `/w/${WORKSPACE}/views?view=${ids.view}&element=${ids.orders}`
  )
  // The selected card's details are a panel that opens when asked for.
  await page
    .getByRole("toolbar", { name: "Selected: Order Service" })
    .getByRole("button", { name: "Details" })
    .click()
  await details.getByRole("link", { name: "Open in Model" }).click()
  await expect(heading).toHaveText("Online Shop")
  await expect(details.getByLabel("Name")).toHaveValue("Order Service")
  await expect(
    tree.getByRole("link", { name: /^Order Service/ })
  ).toHaveAttribute("aria-current", "true")
  await expect(
    tree.getByRole("link", { name: /^Online Shop/ })
  ).toHaveAttribute("aria-current", "page")

  // The heading's action lists the element's views, or says there are none and offers one.
  await main.getByRole("button", { name: "Open in Views" }).click()
  await expect(
    page.getByRole("menuitem", { name: /Online Shop: containers/ })
  ).toBeVisible()
  await page.keyboard.press("Escape")
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.desk}`)
  await main.getByRole("button", { name: "Open in Views" }).click()
  await expect(
    page.getByRole("menuitem", { name: "Not on any view yet." })
  ).toBeVisible()
  await expect(
    page.getByRole("menuitem", { name: "Container diagram" })
  ).toBeVisible()
  await page.keyboard.press("Escape")

  // The arrow keys walk the tree and fold it.
  await tree.getByRole("link", { name: /^Online Shop/ }).focus()
  await page.keyboard.press("ArrowDown")
  await expect(tree.getByRole("link", { name: /^Audit Log/ })).toBeFocused()
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("ArrowLeft")
  await expect(tree.getByRole("link", { name: /^Audit Log/ })).toHaveCount(0)
  await page.keyboard.press("ArrowRight")
  await expect(tree.getByRole("link", { name: /^Audit Log/ })).toBeVisible()

  // A row's menu moves an element: the details open on its parent, which says what a move does.
  await tree.getByRole("link", { name: /^Order Service/ }).click({
    button: "right",
  })
  await page.getByRole("menuitem", { name: "Move…" }).click()
  await expect(details.getByLabel("Parent")).toBeFocused()
  await chooseOption(details.getByLabel("Parent"), "Support Desk")
  await expect(details.getByText("Saving moves it there")).toBeVisible()
  await expect(details.getByText("The view that show it")).toBeVisible()
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  const moved = await (
    await request.get(`${API}/model/containers/${ids.orders}`)
  ).json()
  expect(moved.parent).toBe(ids.desk)
  expect(moved.id).toBe(ids.orders)

  // A move the model forbids is refused where it was asked for, and nothing changes.
  await post(request, "/model/relationships", {
    source: ids.audit,
    target: ids.desk,
    description: "Feeds",
  })
  await page.goto(`/w/${WORKSPACE}/model?element=${ids.audit}`)
  await chooseOption(details.getByLabel("Parent"), "Support Desk")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert").first()).toContainText(
    "has a relationship with"
  )
  const kept = await (
    await request.get(`${API}/model/containers/${ids.audit}`)
  ).json()
  expect(kept.parent).toBe(ids.shop)
  await page.reload()

  // Deleting the system from its own details says what goes, and leaves for the whole model.
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.shop}`)
  await details.getByRole("button", { name: "Delete" }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toContainText(
    "This also deletes 1 container and 1 relationship."
  )
  await expect(dialog).toContainText("This also deletes 1 view.")
  await dialog.getByRole("button", { name: "Delete" }).click()
  await expect(tree.getByRole("link", { name: /^Online Shop/ })).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/w/${WORKSPACE}/model\\??$`))

  // An address that names what is gone says so, in the middle and in the details.
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.shop}`)
  await expect(
    main.getByText("This element is not in the workspace")
  ).toBeVisible()
  await main.getByRole("link", { name: "Show the whole model" }).click()
  await expect(main.getByRole("heading", { name: "People" })).toBeVisible()

  // The tree's filter keeps the path to a match, and offers to clear when nothing matches.
  await page.getByRole("searchbox", { name: "Filter elements" }).fill("order")
  await expect(tree.getByRole("link", { name: /^Support Desk/ })).toBeVisible()
  await expect(tree.getByRole("link", { name: /^Order Service/ })).toBeVisible()
  await expect(tree.getByRole("link", { name: /^Customer/ })).toHaveCount(0)
  await page.getByRole("searchbox", { name: "Filter elements" }).fill("zzz")
  await page.getByRole("button", { name: "Clear the filter" }).click()
  await expect(tree.getByRole("link", { name: /^Customer/ })).toBeVisible()
})

test("on a narrow screen the tree and the details are drawers", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  await page.setViewportSize({ width: 600, height: 900 })
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.shop}`)
  const main = page.getByRole("main")
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Online Shop"
  )
  await expect(page.getByRole("navigation", { name: "Elements" })).toHaveCount(
    0
  )

  await page.getByRole("button", { name: "Explorer" }).click()
  await page
    .getByRole("navigation", { name: "Elements" })
    .getByRole("link", { name: /^Support Desk/ })
    .click()
  // Picking closes the drawer and shows what was picked.
  await expect(page.getByRole("navigation", { name: "Elements" })).toHaveCount(
    0
  )
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Support Desk"
  )
  await page.getByRole("button", { name: "Details" }).click()
  await expect(page.getByRole("dialog").getByLabel("Name")).toHaveValue(
    "Support Desk"
  )
})
