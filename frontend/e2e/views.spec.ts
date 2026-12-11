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

test("a container view is made, arranged by hand and drawn on in the app, and read back through REST and MCP", async ({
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

  // In the app: a container diagram for the system, from the + menu.
  await page.goto(`/w/${WORKSPACE}/views`)
  const details = page.getByRole("complementary", { name: "Details" })
  await page.getByRole("button", { name: "New view" }).click()
  await page
    .getByRole("menuitem", { name: "Container diagram for…", exact: true })
    .click()
  await chooseOption(details.getByLabel("Scope"), "Online Store")
  await details.getByRole("button", { name: "Create view" }).click()
  await expect(page).toHaveURL(/[?&]view=/)
  const viewId = new URL(page.url()).searchParams.get("view")!

  // The cards, and the frame of the system they belong to.
  const canvas = page.locator(".react-flow")
  await expect(card(page, "Web App")).toBeVisible()
  await expect(card(page, "Orders DB")).toBeVisible()
  await expect(card(page, "Shopper")).toBeVisible()
  await expect(
    canvas.locator(".react-flow__node-frame").getByText("Online Store", {
      exact: true,
    })
  ).toBeVisible()

  // Moving a card: the server has it where it was dropped, and keeps it through a reload.
  const first = await cardsOf(request, viewId, names)
  expect(Object.keys(first).sort()).toEqual(["Orders DB", "Shopper", "Web App"])
  const box = await settledBox(card(page, "Orders DB"))
  const grab = centre(box)
  const room = grab.y + 200 < 960 ? 200 : -200
  await drag(page, grab, { x: grab.x, y: grab.y + room })
  await expect
    .poll(async () => (await cardsOf(request, viewId, names))["Orders DB"])
    .not.toEqual(first["Orders DB"])
  const moved = (await cardsOf(request, viewId, names))["Orders DB"]
  // The others stay where they were.
  expect((await cardsOf(request, viewId, names))["Web App"]).toEqual(
    first["Web App"]
  )
  await page.reload()
  await expect(card(page, "Orders DB")).toBeVisible()
  expect((await cardsOf(request, viewId, names))["Orders DB"]).toEqual(moved)
  expect(moved).not.toEqual(first["Orders DB"])

  // Drawing a line from a connection point of one card to one of the other, once both
  // cards have stopped moving after the reload's fit.
  await settledBox(card(page, "Web App"))
  await settledBox(card(page, "Orders DB"))
  await card(page, "Web App").hover()
  const from = card(page, "Web App").getByLabel(
    /^Connection point .* of Web App$/
  )
  const to = card(page, "Orders DB").getByLabel(
    /^Connection point .* of Orders DB$/
  )
  await expect(from).toHaveCount(4)
  await expect(to).toHaveCount(4)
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

  // The relationship's form is on the right, ready for its description.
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

  // The view keeps the sides of the two points the line was drawn between.
  const drawn = await (await request.get(`${API}/views/${viewId}`)).json()
  const line = drawn.lines.find(
    (l: { relationships: string[] }) =>
      l.relationships.length === 1 && l.relationships[0] === made[0].id
  )
  expect(line?.sourceSide).toBeTruthy()
  expect(line?.targetSide).toBeTruthy()

  // An agent reads the line on the view through MCP.
  const outline = await callTool(request, "view_get", {
    workspace: WORKSPACE,
    view: viewId,
  })
  expect(outline).toMatch(/"Web App" -> \S+ "Orders DB" · reads and writes/)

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
