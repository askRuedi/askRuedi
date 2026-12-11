import { expect, test, type APIRequestContext } from "@playwright/test"

import {
  pickedTechnologies,
  pickTechnology,
  openTechnologySearch,
} from "./technology.ts"
import { expectTooltip } from "./tooltip.ts"
import { chooseOption } from "./select.ts"

// A workspace of its own for each run: the test runs again and again on one server.
let WORKSPACE = ""
let API = ""
test.beforeEach(() => {
  WORKSPACE = `tech-e2e-${crypto.randomUUID().slice(0, 8)}`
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

const catalogue = async (request: APIRequestContext) =>
  (await (await request.get(`${API}/technologies?size=200`)).json()).items as {
    id: string
    name: string
    elements: number
    relationships: number
  }[]

/**
 * A shop written the way it was before the catalogue: technologies as text with commas.
 * The API still takes that and makes catalogue entries of it.
 */
async function seed(request: APIRequestContext) {
  const created = await request.post("/api/workspaces", {
    data: { name: "Technology e2e", key: WORKSPACE },
  })
  expect(created.status()).toBe(201)
  const shop = await post(request, "/model/software-systems", {
    name: "Online Shop",
    description: "Where customers place orders",
  })
  const api = await post(request, "/model/containers", {
    name: "Shop API",
    parent: shop,
    technology: "Kotlin, Quarkus",
  })
  const orders = await post(request, "/model/containers", {
    name: "Order Service",
    parent: shop,
    technology: "Kotlin, Quarkus, Java, Docker",
  })
  const hands = await post(request, "/model/relationships", {
    source: api,
    target: orders,
    description: "Hands over checkouts",
    technology: "gRPC, HTTP/2, TLS",
  })
  await post(request, "/technologies", {
    name: "Rust",
    category: "language",
    lifecycle: "planned",
    aliases: ["rs"],
  })
  const view = await post(request, "/views", {
    kind: "container",
    scope: shop,
    name: "Online Shop: containers",
  })
  return { shop, api, orders, hands, view }
}

test("the catalogue lists, finds, edits and guards technologies", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  await page.goto(`/w/${WORKSPACE}`)
  await page
    .getByRole("navigation", { name: "Modules" })
    .getByRole("link", { name: "Technologies" })
    .click()
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Technology catalogue"
  )

  // Every technology, the unused one too, with figures counted from the model.
  await expect(main.getByText(/^8 technologies ·/)).toBeVisible()
  // Nothing is selected, so there is no inspector and the catalogue has the room.
  await expect(details).toHaveCount(0)
  const figure = (label: string) =>
    main.locator("dl > div").filter({ hasText: label }).locator("dd")
  await expect(figure("Technologies")).toHaveText("8")
  await expect(figure("In use")).toHaveText("7")
  await expect(figure("Unused")).toHaveText("1")
  const row = (name: RegExp) => main.getByRole("row", { name })
  const uses = (name: RegExp) => row(name).getByRole("cell").nth(4)
  await expect(uses(/^Kotlin/)).toHaveText("22 E / 0 R")
  await expect(uses(/^gRPC/)).toHaveText("10 E / 1 R")

  // Search goes over aliases; the filters combine with it and are cleared in one go.
  await main.getByRole("searchbox", { name: "Search technologies" }).fill("rs")
  await expect(main.getByText("1 of 8 technologies shown")).toBeVisible()
  await expect(row(/^Rust/)).toBeVisible()
  await main.getByRole("button", { name: "Clear filters" }).click()
  await chooseOption(main.getByLabel("Filter by usage"), "Unused")
  await expect(main.getByRole("row")).toHaveCount(2)
  await chooseOption(main.getByLabel("Filter by lifecycle"), "Active")
  await expect(main.getByText("No technology matches.")).toBeVisible()
  await main.getByRole("button", { name: "Show all" }).click()
  await main.getByRole("button", { name: "Uses" }).click()
  await main.getByRole("button", { name: "Uses" }).click()
  await expect(main.getByRole("row").nth(1)).toContainText("Kotlin")

  // A row opens the technology in the details; the address names it.
  await row(/^Kotlin/).click()
  await expect(page).toHaveURL(/technology=/)
  await expect(details.getByLabel("Name")).toHaveValue("Kotlin")
  const usage = details.getByRole("region", { name: "Usage" })
  const used = (label: string) =>
    usage.locator("dl > div").filter({ hasText: label }).locator("dd")
  await expect(used("Elements")).toHaveText("2")
  await expect(used("Relationships")).toHaveText("0")
  await expect(used("Systems")).toHaveText("1")
  // In use: Delete is there and disabled, with the reason, and what has it is a click away.
  await expect(details.getByRole("button", { name: "Delete" })).toBeDisabled()
  await expect(details).toContainText(
    "In use — remove or replace assignments before deleting."
  )
  await expect(usage).toContainText("2 direct assignments")
  await usage.getByText("View assignments").click()
  const assigned = details.getByRole("region", { name: "Assigned to" })
  await expect(assigned.getByRole("link")).toHaveText([
    "Online Shop / Order Service",
    "Online Shop / Shop API",
  ])

  // Its metadata is saved; a new name shows wherever it is assigned.
  await details.getByLabel("Name").fill("Kotlin 2")
  await details.getByText("Metadata", { exact: true }).click()
  await chooseOption(
    details.getByLabel("Category", { exact: true }),
    "Language"
  )
  await chooseOption(details.getByLabel("Lifecycle"), "Deprecated")
  await chooseOption(details.getByLabel("Radar recommendation"), "Hold")
  await details.getByLabel("Website").fill("javascript:x")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert")).toContainText("Website must be")
  await details.getByLabel("Website").fill("https://kotlinlang.org")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(row(/^Kotlin 2/)).toContainText("Deprecated")
  await expect(row(/^Kotlin 2/)).toContainText("Hold")

  // A name that is taken is refused, whatever its case.
  await details.getByLabel("Name").fill("QUARKUS")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert")).toContainText("already used")
  await details.getByLabel("Name").fill("Kotlin 2")

  // From what has it to the owner, where the picker shows the new name and its state.
  await assigned.getByRole("link", { name: /Order Service/ }).click()
  await expect(page).toHaveURL(new RegExp(`/model\\?scope=${ids.orders}`))
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Kotlin 2", "Quarkus", "Java", "Docker"])
  await expect(
    details.getByRole("listitem").filter({ hasText: "Kotlin 2" })
  ).toContainText("Deprecated")
  // And back, by the name in the picker.
  await details.getByRole("link", { name: "Kotlin 2" }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Kotlin 2")

  // An unused one is added name first, and deleted after a question.
  await main
    .getByRole("button", { name: "Technology", exact: true })
    .first()
    .click()
  await page.getByRole("combobox", { name: "Technologies" }).fill("Micrometer")
  await page
    .getByRole("option", { name: "Create “Micrometer” from scratch" })
    .click()
  await expect(details.getByLabel("Name")).toBeFocused()
  await expect(details.getByLabel("Name")).toHaveValue("Micrometer")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(row(/^Micrometer/)).toContainText("Unknown")
  await expect(row(/^Micrometer/)).toContainText("Unclassified")
  await details.getByRole("button", { name: "Delete" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click()
  await expect(row(/^Micrometer/)).toHaveCount(0)
  expect((await catalogue(request)).map((t) => t.name)).not.toContain(
    "Micrometer"
  )

  // The search in the top bar finds a technology by its alias.
  await page
    .getByRole("searchbox", { name: "Search this workspace" })
    .fill("rs")
  await page.getByRole("link", { name: /^Rust/ }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Rust")
})

test("the picker orders, creates and removes, by pointer and by keyboard", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  await page.goto(
    `/w/${WORKSPACE}/model?scope=${ids.shop}&tab=elements&element=${ids.api}`
  )
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  await expect(details.getByLabel("Name")).toHaveValue("Shop API")
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Kotlin", "Quarkus"])

  // What is chosen already is not offered again; an alias finds its technology.
  const search = page.getByRole("combobox", { name: "Technologies" })
  await openTechnologySearch(details)
  await search.fill("kotlin")
  await expect(
    page.getByRole("dialog").getByText("Kotlin is already in the list.")
  ).toBeVisible()
  await expect(page.getByRole("option", { name: /Create/ })).toHaveCount(0)
  await openTechnologySearch(details)
  await search.fill("rs")
  await expect(page.getByRole("option", { name: /^Rust/ })).toContainText(
    "Language"
  )
  await expect(page.getByRole("option", { name: /^Rust/ })).toContainText(
    "Planned"
  )
  // Enter takes the first match: the whole thing works without a pointer.
  await search.press("Enter")
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Kotlin", "Quarkus", "Rust"])

  // Keyboard reordering: the arrow buttons of a row.
  const up = details.getByRole("button", { name: "Move Rust up" })
  await up.focus()
  await page.keyboard.press("Enter")
  await page.keyboard.press("Enter")
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Rust", "Kotlin", "Quarkus"])
  await expect(
    details.getByRole("button", { name: "Move Rust up" })
  ).toBeDisabled()
  await expect(details.locator("[data-announcement]")).toHaveText(
    "Rust moved to position 1 of 3."
  )
  await details.getByRole("button", { name: "Remove Quarkus" }).click()

  // A new name is created on the spot, and is in the catalogue before the form is saved.
  await pickTechnology(details, "Micrometer")
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Rust", "Kotlin", "Micrometer"])
  expect((await catalogue(request)).map((t) => t.name)).toContain("Micrometer")
  // The other fields of the form are as they were typed.
  await expect(details.getByLabel("Name")).toHaveValue("Shop API")

  // Leaving without saving keeps the element as it was, and the new technology all the same.
  await main.getByRole("link", { name: "Order Service", exact: true }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Discard changes" })
    .click()
  await expect(details.getByLabel("Name")).toHaveValue("Order Service")
  const after = await catalogue(request)
  expect(after.find((t) => t.name === "Micrometer")).toMatchObject({
    elements: 0,
    relationships: 0,
  })
  expect(after.find((t) => t.name === "Kotlin")?.elements).toBe(2)

  // Someone else creates the same name while the picker still offers to: theirs is taken.
  await (await openTechnologySearch(details)).fill("redis")
  await expect(
    page.getByRole("option", { name: "Create “redis”" })
  ).toBeVisible()
  await post(request, "/technologies", { name: "Redis" })
  await page.getByRole("option", { name: "Create “redis”" }).click()
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Kotlin", "Quarkus", "Java", "Docker", "Redis"])
  expect(
    (await catalogue(request)).filter((t) => /redis/i.test(t.name))
  ).toHaveLength(1)

  // Saved in this order; the table shows the first three and counts the rest.
  await details.getByRole("button", { name: "Move Redis up" }).click()
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(main.getByRole("row", { name: /Order Service/ })).toContainText(
    "+2"
  )
  await expectTooltip(
    main.getByRole("row", { name: /Order Service/ }).getByText("+2"),
    "Kotlin, Quarkus, Java, Redis, Docker"
  )
  const saved = await (
    await request.get(`${API}/model/elements/${ids.orders}`)
  ).json()
  expect(saved.technology).toBe("Kotlin, Quarkus, Java, Redis, Docker")

  // The table filters by one technology of the list.
  await page.goto(`/w/${WORKSPACE}/model?all=elements`)
  await chooseOption(main.getByLabel("Filter by technology"), "Redis")
  await expect(main.getByText("1 of 3 elements")).toBeVisible()
})

test("a person and a new relationship take technologies; a diagram shows the first ones", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const cards = async () =>
    (await (await request.get(`${API}/views/${ids.view}`)).json()).elements
  const placed = await cards()

  // A kind C4 asks no technology of can have some all the same.
  await page.goto(`/w/${WORKSPACE}/model?new=person`)
  const details = page.getByRole("complementary", { name: "Details" })
  await details.getByLabel("Name").fill("Developer")
  await pickTechnology(details, "Kotlin")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Developer")
  await expect.poll(() => pickedTechnologies(details)).toEqual(["Kotlin"])

  // The diagram: three on a card and two on a line, the rest as a number, all in the title.
  await page.goto(`/w/${WORKSPACE}/views?view=${ids.view}`)
  const card = page
    .locator(".react-flow__node")
    .filter({ hasText: "Order Service" })
  await expect(card).toContainText("Kotlin, Quarkus, Java +1")
  await expectTooltip(
    card.getByText("Kotlin, Quarkus, Java +1"),
    "Kotlin, Quarkus, Java, Docker"
  )
  const line = page.getByRole("button", { name: /^Hands over checkouts/ })
  await expect(line).toContainText("[gRPC, HTTP/2 +1]")
  await expectTooltip(line, "Hands over checkouts [gRPC, HTTP/2, TLS]")
  await expect(
    page.locator(".react-flow__node").filter({ hasText: "Shop API" })
  ).toContainText("Kotlin, Quarkus")

  // The line's relationship is edited from the view with the same picker, once the view is
  // being edited and Model's form is asked for: the order changes what shows.
  await page.getByRole("button", { name: "Edit", exact: true }).click()
  await line.click()
  await page
    .getByRole("toolbar", { name: /^Selected/ })
    .getByRole("button", { name: "Details" })
    .click()
  await details.getByRole("button", { name: "Edit in the model…" }).click()
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["gRPC", "HTTP/2", "TLS"])
  await details.getByRole("button", { name: "Move TLS up" }).click()
  await details.getByRole("button", { name: "Move TLS up" }).click()
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  await expect(line).toContainText("[TLS, gRPC +1]")
  await expectTooltip(line, "Hands over checkouts [TLS, gRPC, HTTP/2]")

  // A rename in the catalogue reaches the diagram; no card has moved through any of this.
  const tls = (await catalogue(request)).find((t) => t.name === "TLS")!
  const record = await (
    await request.get(`${API}/technologies/${tls.id}`)
  ).json()
  const renamed = await request.put(`${API}/technologies/${tls.id}`, {
    data: { ...record, name: "TLS 1.3" },
  })
  expect(renamed.status()).toBe(200)
  await page.reload()
  await expect(line).toContainText("[TLS 1.3, gRPC +1]")
  await expectTooltip(line, "Hands over checkouts [TLS 1.3, gRPC, HTTP/2]")
  expect(await cards()).toEqual(placed)
})
