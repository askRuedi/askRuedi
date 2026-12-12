import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test"
import { chooseOption } from "./select.ts"

// A workspace of its own for each run: the test runs again and again on one server.
let WORKSPACE = ""
let API = ""
test.beforeEach(() => {
  WORKSPACE = `views-e2e-${crypto.randomUUID().slice(0, 8)}`
  API = `/api/workspaces/${WORKSPACE}`
})

// The canvas needs room for the cards and for a drag of 200 pixels.
test.use({ viewport: { width: 1600, height: 1000 } })

/** Calls one MCP tool the way an agent's client does: initialize, then tools/call. */
async function callTool(
  request: APIRequestContext,
  name: string,
  args: Record<string, unknown>
): Promise<string> {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  }
  const rpc = async (
    body: Record<string, unknown>,
    session?: string
  ): Promise<{ session?: string; result?: unknown }> => {
    const response = await request.post("/mcp", {
      headers: session ? { ...headers, "Mcp-Session-Id": session } : headers,
      data: { jsonrpc: "2.0", ...body },
    })
    expect(response.ok(), `MCP ${String(body.method)}`).toBeTruthy()
    const text = await response.text()
    // The answer is plain JSON or one server-sent event carrying it.
    const json = text.startsWith("{")
      ? text
      : (text.split("\n").find((line) => line.startsWith("data:")) ?? "")
          .slice(5)
          .trim()
    return {
      session: response.headers()["mcp-session-id"],
      result: json ? JSON.parse(json).result : undefined,
    }
  }
  const { session } = await rpc({
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ruedi-e2e", version: "1" },
    },
  })
  await rpc({ method: "notifications/initialized" }, session)
  const { result } = await rpc(
    { id: 2, method: "tools/call", params: { name, arguments: args } },
    session
  )
  return (result as { content: { text: string }[] }).content[0].text
}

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

type Card = { element: string; x: number; y: number }

/** The cards of a view as the server has them, by element name. */
async function cardsOf(
  request: APIRequestContext,
  viewId: string,
  names: Map<string, string>
): Promise<Record<string, Card>> {
  const response = await request.get(`${API}/views/${viewId}`)
  expect(response.status()).toBe(200)
  const view = await response.json()
  return Object.fromEntries(
    (view.elements as Card[]).map((card) => [names.get(card.element), card])
  )
}

const centre = (box: {
  x: number
  y: number
  width: number
  height: number
}) => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
})

/** A press-drag-release with several pointer steps, which is what React Flow needs. */
async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(
    from.x + (to.x - from.x) / 3,
    from.y + (to.y - from.y) / 3,
    {
      steps: 5,
    }
  )
  await page.mouse.move(to.x, to.y, { steps: 15 })
  await page.mouse.up()
}

/**
 * Where something is once it has stopped moving (a fit of the viewport may still be
 * animating): two reads in a row agree.
 */
async function settledBox(locator: Locator) {
  let last = await locator.boundingBox()
  await expect
    .poll(async () => {
      const now = await locator.boundingBox()
      const same = now !== null && JSON.stringify(now) === JSON.stringify(last)
      last = now
      return same
    })
    .toBe(true)
  return last!
}

/** A card on the canvas, by the name it shows. */
const card = (page: Page, name: string): Locator =>
  page
    .locator(".react-flow__node-card")
    .filter({ has: page.getByText(name, { exact: true }) })

/** The cards and lines of a view as the server has them: what a layout is. */
async function layoutOf(request: APIRequestContext, viewId: string) {
  const view = await (await request.get(`${API}/views/${viewId}`)).json()
  return JSON.stringify([view.elements, view.lines])
}

test("a container view is made, read, edited with undo, drawn on, exported and imported in the app, and read back through REST and MCP", async ({
  page,
  request,
}) => {
  // The model, through REST: the shop's Online Store, with the person that uses it.
  const created = await request.post("/api/workspaces", {
    data: { name: `Views e2e ${WORKSPACE}`, key: WORKSPACE },
  })
  expect(created.status()).toBe(201)
  const store = await post(request, "/model/software-systems", {
    name: "Online Store",
  })
  const webApp = await post(request, "/model/containers", {
    name: "Web App",
    parent: store,
    technology: "React",
  })
  const ordersDb = await post(request, "/model/containers", {
    name: "Orders DB",
    parent: store,
    containerType: "database",
  })
  const shopper = await post(request, "/model/people", {
    name: "Shopper",
    external: true,
  })
  await post(request, "/model/relationships", {
    source: shopper,
    target: webApp,
    description: "browses",
  })
  const names = new Map([
    [store, "Online Store"],
    [webApp, "Web App"],
    [ordersDb, "Orders DB"],
    [shopper, "Shopper"],
  ])

  // In the app: the library is empty and offers a view; the dialog asks for level and scope.
  await page.goto(`/w/${WORKSPACE}/views`)
  const main = page.getByRole("main")
  await expect(main.getByRole("heading", { name: "Views" })).toBeVisible()
  await expect(main).toContainText("This workspace has no views yet.")
  await main.getByRole("button", { name: "New view" }).first().click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("radio")).toHaveCount(4)
  await dialog.getByRole("radio", { name: /Container diagram/ }).click()
  await expect(
    dialog.getByRole("button", { name: "Create view" })
  ).toBeDisabled()
  await chooseOption(dialog.getByLabel("Scope"), "Online Store")
  await expect(dialog.getByLabel("Name")).toHaveValue(
    "Online Store: containers"
  )
  await dialog.getByRole("button", { name: "Create view" }).click()
  await expect(page).toHaveURL(/[?&]view=/)
  const viewId = new URL(page.url()).searchParams.get("view")!

  // The cards, and the frame of the system they belong to, under the view's own head.
  const canvas = page.locator(".react-flow")
  await expect(
    main.getByRole("heading", { name: "Online Store: containers" })
  ).toBeVisible()
  await expect(card(page, "Web App")).toBeVisible()
  await expect(card(page, "Orders DB")).toBeVisible()
  await expect(card(page, "Shopper")).toBeVisible()
  await expect(
    canvas.locator(".react-flow__node-frame").getByText("Online Store", {
      exact: true,
    })
  ).toBeVisible()

  // The view opens to be read: a drag moves nothing, and no connection point shows.
  const first = await cardsOf(request, viewId, names)
  expect(Object.keys(first).sort()).toEqual(["Orders DB", "Shopper", "Web App"])
  await expect(main.getByText("Read-only")).toBeVisible()
  const grab = centre(await settledBox(card(page, "Orders DB")))
  await drag(page, grab, { x: grab.x, y: grab.y + (grab.y < 480 ? 150 : -150) })
  await card(page, "Orders DB").hover()
  await expect(
    card(page, "Orders DB")
      .getByLabel(/^Connection point/)
      .first()
  ).toHaveCSS("opacity", "0")
  expect(await cardsOf(request, viewId, names)).toEqual(first)

  // Editing is entered on purpose. Moving a card: the server has it where it was dropped.
  // (The drag while reading moved the canvas, so the card is looked up again.)
  const undo = main.getByRole("button", { name: /^Undo/ })
  const redo = main.getByRole("button", { name: /^Redo/ })
  await main.getByRole("button", { name: "Edit", exact: true }).click()
  await expect(undo).toHaveAttribute("aria-disabled", "true")
  await main.getByRole("button", { name: "Fit to view" }).click()
  const held = centre(await settledBox(card(page, "Orders DB")))
  await drag(page, held, { x: held.x, y: held.y + (held.y < 480 ? 150 : -150) })
  await expect
    .poll(async () => (await cardsOf(request, viewId, names))["Orders DB"])
    .not.toEqual(first["Orders DB"])
  const moved = (await cardsOf(request, viewId, names))["Orders DB"]
  // The others stay where they were.
  expect((await cardsOf(request, viewId, names))["Web App"]).toEqual(
    first["Web App"]
  )
  await expect(main.getByRole("status").first()).toHaveText("Saved · 1 change")

  // Undo takes the move back, by the keyboard; redo does it again, by its button.
  await expect(undo).toHaveAccessibleName("Undo: Move")
  await canvas.locator(".react-flow__pane").click({ position: { x: 5, y: 5 } })
  await page.keyboard.press("ControlOrMeta+z")
  await expect
    .poll(async () => (await cardsOf(request, viewId, names))["Orders DB"])
    .toEqual(first["Orders DB"])
  await expect(redo).toHaveAccessibleName("Redo: Move")
  await redo.click()
  await expect
    .poll(async () => (await cardsOf(request, viewId, names))["Orders DB"])
    .toEqual(moved)

  // The move is kept through a reload, which opens the view to be read again.
  await page.reload()
  await expect(card(page, "Orders DB")).toBeVisible()
  expect((await cardsOf(request, viewId, names))["Orders DB"]).toEqual(moved)
  await expect(main.getByText("Read-only")).toBeVisible()
  await main.getByRole("button", { name: "Edit", exact: true }).click()

  // Drawing a line from a connection point of one card to one of the other, once both
  // cards have stopped moving after the reload's fit. A card has sixteen points.
  await settledBox(card(page, "Web App"))
  await settledBox(card(page, "Orders DB"))
  await card(page, "Web App").hover()
  const from = card(page, "Web App").getByLabel(
    /^Connection point .* of Web App$/
  )
  const to = card(page, "Orders DB").getByLabel(
    /^Connection point .* of Orders DB$/
  )
  await expect(from).toHaveCount(16)
  await expect(to).toHaveCount(16)
  // The two points that lie closest to each other.
  const points = async (handles: Locator) =>
    Promise.all(
      (await handles.all()).map(async (h) => centre((await h.boundingBox())!))
    )
  const sources = await points(from)
  const targets = await points(to)
  let best = { a: sources[0], b: targets[0], d: Infinity }
  for (const a of sources) {
    for (const b of targets) {
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (d < best.d) best = { a, b, d }
    }
  }
  await drag(page, best.a, best.b)

  // Model's form for the new relationship opens beside the canvas, ready for its description.
  const details = page.getByRole("complementary", {
    name: "Relationship details",
  })
  await expect(page).toHaveURL(/[?&]relationship=/)
  await expect(details.getByLabel("Source")).toBeVisible()
  await details.getByLabel("Description").fill("reads and writes")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")

  // The model has it, through REST.
  const model = await (await request.get(`${API}/model`)).json()
  const made = model.relationships.filter(
    (r: { source: string; target: string }) =>
      r.source === webApp && r.target === ordersDb
  )
  expect(made).toHaveLength(1)
  expect(made[0].description).toBe("reads and writes")

  // The view keeps the two points the line was drawn between: a side and how far along it.
  const lineOf = async () =>
    (await (await request.get(`${API}/views/${viewId}`)).json()).lines.find(
      (l: { relationships: string[] }) =>
        l.relationships.length === 1 && l.relationships[0] === made[0].id
    )
  const line = await lineOf()
  expect(line?.sourceSide).toBeTruthy()
  expect(line?.targetSide).toBeTruthy()
  expect([0, 25, 50, 75, 100]).toContain(line?.sourceAt)

  // The line's routing is its own on this view, and one step back from it.
  await details.getByRole("button", { name: "Details", exact: true }).click()
  await details.getByRole("radio", { name: "Straight" }).click()
  await expect.poll(async () => (await lineOf())?.routing).toBe("straight")
  await details
    .getByRole("button", { name: "Close relationship details" })
    .click()
  await page.keyboard.press("Escape")
  await page.keyboard.press("ControlOrMeta+z")
  await expect.poll(async () => (await lineOf())?.routing ?? null).toBeNull()
  await redo.click()
  await expect.poll(async () => (await lineOf())?.routing).toBe("straight")

  // An agent reads the line on the view through MCP, with its points and its routing.
  const outline = await callTool(request, "view_get", {
    workspace: WORKSPACE,
    view: viewId,
  })
  expect(outline).toMatch(/"Web App" -> \S+ "Orders DB" · reads and writes/)
  expect(outline).toMatch(/\[sides \w+@\d+→\w+@\d+\] \[routing straight\]/)

  // The diagram is exported as it is, and the export changes nothing.
  await main.getByRole("button", { name: "Done" }).click()
  const transfer = main.getByRole("button", { name: "Import / export" })
  const exported = await layoutOf(request, viewId)
  const save = async (item: string) => {
    await transfer.click()
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: item }).click(),
    ])
    return download
  }
  const json = await save("Export JSON")
  expect(json.suggestedFilename()).toBe("online-store-containers.json")
  const jsonPath = await json.path()
  const svg = await save("Export SVG")
  expect(svg.suggestedFilename()).toBe("online-store-containers.svg")
  const picture = await (
    await import("node:fs/promises")
  ).readFile(await svg.path(), "utf8")
  expect(picture).toContain("<title>Online Store: containers</title>")
  expect(picture).toContain(">reads and writes<")
  expect(picture).not.toContain("react-flow")
  const png = await save("Export PNG")
  expect(png.suggestedFilename()).toBe("online-store-containers.png")
  expect(await layoutOf(request, viewId)).toBe(exported)

  // The layout is changed through REST, as an agent might; the import puts the file's back.
  expect((await request.post(`${API}/views/${viewId}/arrange`)).status()).toBe(
    200
  )
  expect(
    (
      await request.put(`${API}/views/${viewId}/relationships/${made[0].id}`, {
        data: {},
      })
    ).status()
  ).toBe(200)
  expect(await layoutOf(request, viewId)).not.toBe(exported)
  await page.reload()
  await transfer.click()
  await page.getByRole("menuitem", { name: "Import JSON…" }).click()
  const importing = page.getByRole("dialog")
  const confirm = importing.getByRole("button", { name: "Import", exact: true })
  await expect(confirm).toBeDisabled()
  // Cancelled, nothing changes.
  await importing.getByRole("button", { name: "Cancel" }).click()
  expect(await layoutOf(request, viewId)).not.toBe(exported)
  // A file that is no export is refused, with the reason.
  await transfer.click()
  await page.getByRole("menuitem", { name: "Import JSON…" }).click()
  await importing.locator("input[type=file]").setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"hello":"world"}'),
  })
  await expect(importing.getByRole("alert")).toContainText(
    "not a view exported from askRuedi"
  )
  await expect(confirm).toBeDisabled()
  // The export says what it would do, and does it once confirmed.
  await importing.locator("input[type=file]").setInputFiles(jsonPath)
  await expect(importing).toContainText("Replaces the layout of this diagram")
  await expect(importing).toContainText("3 elements")
  await confirm.click()
  await expect(importing).toHaveCount(0)
  await expect(main.getByRole("status")).toContainText(
    "Imported the layout from"
  )
  expect(await layoutOf(request, viewId)).toBe(exported)
  await expect(main.getByText("Read-only")).toBeVisible()

  // In Model, the element's Views section links to the view.
  await page.goto(`/w/${WORKSPACE}/model`)
  const tree = page.getByRole("navigation", { name: "Elements" })
  await tree.getByRole("link", { name: /^Web App/ }).click()
  const section = page
    .getByRole("complementary", { name: "Details" })
    .getByRole("region", { name: "Views" })
  const link = section.getByRole("link", { name: /Online Store/ })
  await expect(link).toBeVisible()
  await link.click()
  await expect(page).toHaveURL(new RegExp(`/views\\?view=${viewId}`))
  await expect(card(page, "Web App")).toBeVisible()
})
