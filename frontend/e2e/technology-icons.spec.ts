import { mkdirSync } from "node:fs"
import { join } from "node:path"

import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test"

import { pickedTechnologies } from "./technology.ts"

// A workspace of its own for each test: the tests run again and again on one server.
let WORKSPACE = ""
let API = ""
test.beforeEach(() => {
  WORKSPACE = `tech-wp4-${crypto.randomUUID().slice(0, 8)}`
  API = `/api/workspaces/${WORKSPACE}`
})

test.use({ viewport: { width: 1536, height: 960 } })

/** With RUEDI_SCREENSHOTS set to a folder, the states the design shows are saved there. */
async function shot(page: Page, name: string) {
  const folder = process.env.RUEDI_SCREENSHOTS
  if (!folder) return
  mkdirSync(folder, { recursive: true })
  await page.screenshot({ path: join(folder, `${name}.png`) })
}

async function post(
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>
): Promise<string> {
  const response = await request.post(`${API}${path}`, { data })
  expect(response.status(), `POST ${path}`).toBe(201)
  return (await response.json()).id
}

type Entry = {
  id: string
  name: string
  icon: string | null
  category: string | null
  lifecycle: string
  radar: string
  starter: string | null
}
const catalogue = async (request: APIRequestContext) =>
  (await (await request.get(`${API}/technologies?size=200`)).json())
    .items as Entry[]

/** A shop with one container and nothing in its catalogue. */
async function seed(request: APIRequestContext) {
  const created = await request.post("/api/workspaces", {
    data: { name: "Icons e2e", key: WORKSPACE },
  })
  expect(created.status()).toBe(201)
  const shop = await post(request, "/model/software-systems", {
    name: "Online Shop",
  })
  const orders = await post(request, "/model/containers", {
    name: "Order Service",
    parent: shop,
  })
  return { shop, orders }
}

// A one-pixel PNG, and an SVG that would run a script and fetch a picture if it were ever treated as markup.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
)
const SVG = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" onload="window.pwned = 1">
     <script>window.pwned = 1</script>
     <rect width="64" height="64" rx="12" fill="#155e75"/><path d="M32 14 50 50H14Z" fill="#fff"/>
     <image href="https://evil.example/track.png" width="1" height="1"/>
   </svg>`
)

test("an empty workspace is offered suggestions; picking Angular adds it once and assigns it", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  expect(await catalogue(request)).toEqual([])
  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.orders}`)
  const details = page.getByRole("complementary", { name: "Details" })
  const search = details.getByRole("combobox", { name: "Technologies" })
  const option = (name: string | RegExp) =>
    details.getByRole("listbox").getByRole("option", { name })

  // Before anything is typed: nothing of the workspace, a few well-known suggestions, nothing to create.
  await search.click()
  await expect(
    details.getByText("No technologies in this workspace yet.")
  ).toBeVisible()
  await expect(details.getByText("Suggested technologies")).toBeVisible()
  await expect(option(/^Java/)).toBeVisible()
  await expect(option(/from scratch/)).toHaveCount(0)

  await search.fill("ang")
  await expect(
    details.getByText("In this workspace", { exact: true })
  ).toBeVisible()
  await expect(
    details.getByText("Add to your workspace and assign")
  ).toBeVisible()
  // Angular with its logo, AngularJS as a technology of its own, and the text typed as it is.
  await expect(option(/^Angular Framework/)).toContainText("Add")
  await expect(option(/^AngularJS/)).toBeVisible()
  await expect(option(/^Angular Framework/).locator("img")).toHaveAttribute(
    "src",
    "/api/technology-icons/devicon/angular.svg"
  )
  await expect(option("Create “ang” from scratch")).toBeVisible()
  // The logo is served by the application itself and has loaded.
  await expect
    .poll(() =>
      option(/^Angular Framework/)
        .locator("img")
        .evaluate(
          (img) => (img as unknown as { naturalWidth: number }).naturalWidth > 0
        )
    )
    .toBe(true)
  await shot(page, "01-picker-empty-workspace")
  // Looking adds nothing.
  expect(await catalogue(request)).toEqual([])

  await option(/^Angular Framework/).click()
  await expect.poll(() => pickedTechnologies(details)).toEqual(["Angular"])
  const added = await catalogue(request)
  expect(added).toHaveLength(1)
  expect(added[0]).toMatchObject({
    name: "Angular",
    icon: "devicon:angular",
    category: "framework_library",
    lifecycle: "unknown",
    radar: "unclassified",
    starter: "angular",
  })
  // The entry is in the catalogue; the container has it only once its form is saved.
  const container = async () =>
    (await (await request.get(`${API}/model/containers/${ids.orders}`)).json())
      .technologies as string[]
  expect(await container()).toEqual([])
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  expect(await container()).toEqual([added[0].id])

  // It has moved to the workspace: not suggested again, and in the list already.
  await search.fill("ang")
  await expect(option(/^AngularJS/)).toBeVisible()
  await expect(option(/^Angular Framework/)).toHaveCount(0)
  await expect(
    details.getByText("Angular is already in the list.")
  ).toBeVisible()

  // Typed in full it is the workspace's own: nothing to add and nothing to create.
  await search.fill("Angular")
  await expect(option(/from scratch/)).toHaveCount(0)

  // A name of one's own is created as typed, without icon or category, and assigned.
  await search.fill("ang")
  await option("Create “ang” from scratch").click()
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["Angular", "ang"])
  // The form is left without saving: the catalogue keeps the new entry, the container not.
  await page.reload()
  await expect.poll(() => pickedTechnologies(details)).toEqual(["Angular"])
  const after = await catalogue(request)
  expect(after.map((t) => t.name).sort()).toEqual(["Angular", "ang"])
  expect(after.find((t) => t.name === "ang")).toMatchObject({
    icon: null,
    category: null,
    starter: null,
  })
})

test("workspace entries, suggestions and creating stay apart, on a relationship too", async ({
  page,
  request,
}) => {
  const ids = await seed(request)
  const material = await post(request, "/technologies", {
    name: "Angular Material",
    category: "framework_library",
  })
  const ts = await post(request, "/technologies", {
    name: "TypeScript",
    category: "language",
    icon: "devicon:typescript",
    aliases: ["TS"],
  })
  await request.put(`${API}/model/containers/${ids.orders}`, {
    data: {
      name: "Order Service",
      parent: ids.shop,
      technologies: [ts],
      version: 1,
    },
  })
  const db = await post(request, "/model/containers", {
    name: "Order Database",
    parent: ids.shop,
  })
  const reads = await post(request, "/model/relationships", {
    source: ids.orders,
    target: db,
    description: "Reads orders",
  })

  await page.goto(`/w/${WORKSPACE}/model?scope=${ids.orders}`)
  const details = page.getByRole("complementary", { name: "Details" })
  const search = details.getByRole("combobox", { name: "Technologies" })
  const option = (name: string | RegExp) =>
    details.getByRole("listbox").getByRole("option", { name })
  await expect.poll(() => pickedTechnologies(details)).toEqual(["TypeScript"])

  await search.fill("ang")
  // The workspace's own entry first; the starters it does not have after it; the text last.
  const names = () =>
    details
      .getByRole("listbox")
      .locator("[cmdk-item] .truncate.font-medium")
      .allInnerTexts()
  await expect
    .poll(names)
    .toEqual([
      "Angular Material",
      "Angular",
      "AngularJS",
      "Django",
      "Go",
      "Create “ang” from scratch",
    ])
  await shot(page, "02-picker-mixed")

  // What the workspace has is only ever found there, by alias too, and never created again.
  await search.fill("ts")
  await expect(
    details.getByText("TypeScript is already in the list.")
  ).toBeVisible()
  await expect(option(/from scratch/)).toHaveCount(0)
  await search.fill("angular material")
  await expect(option(/^Angular Material/)).toBeVisible()
  await expect(option(/from scratch/)).toHaveCount(0)
  await expect(details.getByText("Suggested technologies")).toHaveCount(0)
  await shot(page, "03-picker-existing-only")
  await option(/^Angular Material/).click()
  await expect
    .poll(() => pickedTechnologies(details))
    .toEqual(["TypeScript", "Angular Material"])
  expect((await catalogue(request)).map((t) => t.id).sort()).toEqual(
    [material, ts].sort()
  )

  // The same search on a relationship: a suggestion is added and put on its list.
  await page.goto(
    `/w/${WORKSPACE}/model?page=relationships&relationship=${reads}`
  )
  await expect(details.getByLabel("Description")).toHaveValue("Reads orders")
  await search.fill("postgres")
  await option(/^PostgreSQL/).click()
  await expect.poll(() => pickedTechnologies(details)).toEqual(["PostgreSQL"])
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  const relationship = await (
    await request.get(`${API}/model/relationships/${reads}`)
  ).json()
  expect(relationship.technology).toBe("PostgreSQL")
})

test("the catalogue adds with the same search; an icon is chosen from the library or uploaded, and removed", async ({
  page,
  request,
}) => {
  await seed(request)
  await page.goto(`/w/${WORKSPACE}/technologies`)
  const main = page.getByRole("main")
  const details = page.getByRole("complementary", { name: "Details" })
  const search = page.getByRole("combobox", { name: "Technologies" })
  const row = (name: RegExp) => main.getByRole("row", { name })
  const technology = async (name: string) =>
    (await catalogue(request)).find((t) => t.name === name)!

  // + Technology: a suggestion is added to the workspace (there is nothing to assign it to) and opened.
  await main
    .getByRole("button", { name: "Technology", exact: true })
    .first()
    .click()
  await search.fill("react")
  await expect(
    page.getByText("Add to your workspace", { exact: true })
  ).toBeVisible()
  await page.getByRole("option", { name: /^React/ }).click()
  await expect(details.getByLabel("Name")).toHaveValue("React")
  await expect(row(/^React/).locator("img")).toHaveAttribute(
    "src",
    "/api/technology-icons/devicon/react.svg"
  )
  await expect(details.getByText("Library icon")).toBeVisible()
  await shot(page, "04-icon-field")

  // The library: searched, one logo picked, nothing changed until "Use icon" and then Save.
  await details.getByRole("button", { name: "Change icon" }).click()
  const dialog = page.getByRole("dialog", { name: "Choose technology icon" })
  await expect(dialog.getByRole("tab", { name: "Library" })).toHaveAttribute(
    "aria-selected",
    "true"
  )
  await expect(dialog.getByText(/^\d+ technology logos$/)).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Show more" })).toBeVisible()
  await expect(dialog.getByText("Selected: react")).toBeVisible()
  // The logos are pictures served by the application, and they have loaded.
  await expect
    .poll(() =>
      dialog
        .getByRole("group", { name: "Logos" })
        .locator("img")
        .evaluateAll((imgs) =>
          imgs
            .slice(0, 12)
            .every(
              (img) =>
                (img as unknown as { naturalWidth: number }).naturalWidth > 0
            )
        )
    )
    .toBe(true)
  await shot(page, "05-icon-library")
  await dialog.getByRole("searchbox", { name: "Search icons" }).fill("vue")
  const logos = dialog.getByRole("group", { name: "Logos" }).getByRole("button")
  // The logo of that name first, then those that are found by the word.
  await expect(logos.first()).toHaveAccessibleName("Vue.js")
  await expect(dialog.getByRole("button", { name: "Show more" })).toHaveCount(0)
  // Cancel leaves the icon as it was.
  await dialog.getByRole("button", { name: "Vue.js" }).click()
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog).toHaveCount(0)
  await expect(details.getByText("react", { exact: true })).toBeVisible()

  await details.getByRole("button", { name: "Change icon" }).click()
  await dialog.getByRole("searchbox", { name: "Search icons" }).fill("zzzz")
  await expect(dialog.getByText(/No logo matches “zzzz”/)).toBeVisible()
  await dialog.getByRole("searchbox", { name: "Search icons" }).fill("vue")
  await dialog.getByRole("button", { name: "Vue.js" }).click()
  await expect(dialog.getByRole("button", { name: "Vue.js" })).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await expect(dialog.getByText("Selected: Vue.js")).toBeVisible()
  // Arrow keys move through the grid.
  await page.keyboard.press("ArrowRight")
  await expect(logos.nth(1)).toBeFocused()
  await dialog.getByRole("button", { name: "Use icon" }).click()
  await expect(
    details.getByText("The icon changes when you save.")
  ).toBeVisible()
  expect((await technology("React")).icon).toBe("devicon:react")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  expect((await technology("React")).icon).toBe("devicon:vuejs")
  await expect(row(/^React/).locator("img")).toHaveAttribute(
    "src",
    "/api/technology-icons/devicon/vuejs.svg"
  )

  // A file of one's own. What is no picture is refused before anything is sent.
  await details.getByRole("button", { name: "Change icon" }).click()
  await dialog.getByRole("tab", { name: "Upload custom" }).click()
  const file = dialog.getByLabel("Icon file")
  await file.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a picture"),
  })
  await expect(dialog.getByRole("alert")).toContainText(
    "Choose a PNG, JPEG, WebP or SVG picture."
  )
  await expect(dialog.getByRole("button", { name: "Use icon" })).toBeDisabled()
  // What claims to be a PNG and is not: the server refuses it, and the icon stays.
  await file.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("<script>alert(1)</script>"),
  })
  await dialog.getByRole("button", { name: "Use icon" }).click()
  await expect(dialog.getByRole("alert")).toContainText(
    "The technology keeps the icon it has."
  )
  await shot(page, "07-icon-upload-refused")
  expect((await technology("React")).icon).toBe("devicon:vuejs")

  // An SVG is shown as a picture and sent as pixels: its script never runs and never reaches the server.
  await file.setInputFiles({
    name: "company-platform.svg",
    mimeType: "image/svg+xml",
    buffer: SVG,
  })
  await expect(dialog.getByText("company-platform.svg")).toBeVisible()
  await expect(dialog.getByText(/Ready to use, not uploaded yet/)).toBeVisible()
  await expect(
    dialog.getByRole("img", { name: "Preview of company-platform.svg" })
  ).toBeVisible()
  await shot(page, "06-icon-upload")
  // Remove takes the file away again; choosing it once more brings it back.
  await dialog.getByRole("button", { name: "Remove" }).click()
  await expect(dialog.getByText("company-platform.svg")).toHaveCount(0)
  await file.setInputFiles({
    name: "company-platform.svg",
    mimeType: "image/svg+xml",
    buffer: SVG,
  })
  await dialog.getByRole("button", { name: "Use icon" }).click()
  await expect(dialog).toHaveCount(0)
  await expect(details.getByText("Custom icon")).toBeVisible()
  // Uploaded, but not the technology's until it is saved.
  expect((await technology("React")).icon).toBe("devicon:vuejs")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  const uploaded = (await technology("React")).icon!
  expect(uploaded).toMatch(/^upload:[0-9a-f-]{36}$/)
  const address = `${API}/technologies/icons/${uploaded.slice(7)}`
  const picture = await request.get(address)
  expect(picture.status()).toBe(200)
  expect(picture.headers()["content-type"]).toBe("image/png")
  expect(picture.headers()["x-content-type-options"]).toBe("nosniff")
  expect((await picture.body()).subarray(1, 4).toString()).toBe("PNG")
  await expect(row(/^React/).locator("img")).toHaveAttribute("src", address)
  expect(await page.evaluate("'pwned' in window")).toBe(false)
  // The picture survives a reload: it comes from the server's storage.
  await page.reload()
  await expect
    .poll(() =>
      row(/^React/)
        .locator("img")
        .evaluate(
          (img) => (img as unknown as { naturalWidth: number }).naturalWidth > 0
        )
    )
    .toBe(true)

  // A PNG goes as it is.
  await details.getByRole("button", { name: "Change icon" }).click()
  await dialog.getByRole("tab", { name: "Upload custom" }).click()
  await file.setInputFiles({
    name: "dot.png",
    mimeType: "image/png",
    buffer: PNG,
  })
  await dialog.getByRole("button", { name: "Use icon" }).click()
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  const second = (await technology("React")).icon!
  expect(second).not.toBe(uploaded)
  // The picture it had before is gone with the change.
  expect((await request.get(address)).status()).toBe(404)

  // Remove icon: the initial again, and the file goes when that is saved.
  await details.getByRole("button", { name: "Remove icon" }).click()
  await expect(details.getByText("No icon")).toBeVisible()
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  expect((await technology("React")).icon).toBeNull()
  await expect(row(/^React/).locator("img")).toHaveCount(0)
  expect(
    (await request.get(`${API}/technologies/icons/${second.slice(7)}`)).status()
  ).toBe(404)

  // A name of one's own opens the new technology's form with that name; nothing exists until it is saved.
  await main
    .getByRole("button", { name: "Technology", exact: true })
    .first()
    .click()
  await search.fill("Our Platform")
  await page
    .getByRole("option", { name: "Create “Our Platform” from scratch" })
    .click()
  await expect(details.getByLabel("Name")).toHaveValue("Our Platform")
  expect((await catalogue(request)).map((t) => t.name)).toEqual(["React"])
  await details.getByRole("button", { name: "Save" }).click()
  await expect(row(/^Our Platform/)).toBeVisible()
  expect(await technology("Our Platform")).toMatchObject({
    icon: null,
    starter: null,
  })
  // An entry of the workspace is found by the same search and opened, not added again.
  await main
    .getByRole("button", { name: "Technology", exact: true })
    .first()
    .click()
  await search.fill("react")
  await page.getByRole("option", { name: /^React/ }).click()
  await expect(details.getByLabel("Name")).toHaveValue("React")
  expect(await catalogue(request)).toHaveLength(2)
})

test("settings are a page: the colour mode of one's own, and the deployment's file storage", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Profile" }).click()
  await page.getByRole("menuitem", { name: "Settings" }).click()
  await expect(page).toHaveURL(/\/settings$/)
  const nav = page.getByRole("navigation", { name: "Settings" })
  await expect(nav.getByRole("link", { name: "Appearance" })).toHaveAttribute(
    "aria-current",
    "page"
  )
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Appearance")
  await page.getByRole("radio", { name: "Dark" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
  await shot(page, "08-settings-appearance-dark")
  await page.getByRole("radio", { name: "Light" }).click()
  await expect(page.locator("html")).toHaveClass(/light/)
  // Kept for the next visit.
  await page.reload()
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked()

  await nav.getByRole("link", { name: "File storage" }).click()
  await expect(page).toHaveURL(/\/settings\/storage$/)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "File storage"
  )
  await expect(page.getByText("Local filesystem")).toBeVisible()
  // The directory is shown, not edited: it is the deployment's.
  await expect(page.getByLabel("Data directory")).not.toBeEditable()
  await expect(page.getByLabel("Data directory")).toHaveValue(/files$/)
  await expect(page.getByText("RUEDI_STORAGE_LOCAL_ROOT")).toBeVisible()
  await expect(page.getByText(/^Usable/)).toBeVisible()
  await expect(page.getByRole("button", { name: /Save/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Test configuration" }).click()
  await expect(page.getByRole("status")).toHaveText(
    "Tested just now: the directory works."
  )
  await shot(page, "09-settings-file-storage")
})
