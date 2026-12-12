// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import "@/test/dom"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ModulesContext } from "@/shell/ModulesContext"
import { WorkspaceShell } from "@/shell/WorkspaceShell"
import { modelModule } from "../model"
import { viewsModule } from "./index"
import { containerView } from "./testViews"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const shop = containerView()
// A second view of the same model, with nothing on it yet.
const views = [
  shop.detail,
  {
    ...shop.detail,
    id: "components",
    kind: "component" as const,
    scope: shop.orders.id,
    name: "Order Service: components",
    elements: [],
    lines: [],
  },
]

/** What the server says about itself, for the top bar. */
const ABOUT = { version: "test", mcp: { enabled: true, path: "/mcp" } }

/** The server of one workspace: its views, its model, and what it was asked to change. */
function server(list = views) {
  const changes: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET"
      const json = (status: number, data: unknown) =>
        new Response(status === 204 ? null : JSON.stringify(data), {
          status,
          headers: { "Content-Type": "application/json" },
        })
      const path = url.replace(/\?.*$/, "")
      if (method !== "GET") changes.push(`${method} ${path}`)
      if (method === "DELETE") return json(204, null)
      if (method === "POST" && path.endsWith("/views")) {
        return json(201, { ...shop.detail, id: "made", name: "Made" })
      }
      const one = list.find((v) => path.endsWith(`/views/${v.id}`))
      if (one) return json(200, one)
      if (path.endsWith("/views/made")) {
        return json(200, { ...shop.detail, id: "made", name: "Made" })
      }
      if (path.endsWith("/views")) {
        return json(200, {
          items: list,
          total: list.length,
          page: 1,
          size: 200,
        })
      }
      if (path.endsWith("/model")) return json(200, shop.model)
      if (path.endsWith("/workspaces/acme")) {
        return json(200, { key: "acme", name: "Acme Corp", colour: "blue" })
      }
      if (path.endsWith("/workspaces")) {
        return json(200, { items: [], total: 0, page: 1, size: 25 })
      }
      return json(200, ABOUT)
    })
  )
  return changes
}

function Address() {
  const { search } = useLocation()
  return <output aria-label="Address">{search}</output>
}

/** Views in the frame of its workspace, at an address. */
function at(search = "") {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[`/w/acme/views${search}`]}>
        <ModulesContext value={[modelModule, viewsModule]}>
          <TooltipProvider>
            <Routes>
              <Route
                path="/w/:workspace/:module"
                element={<WorkspaceShell />}
              />
            </Routes>
            <Address />
          </TooltipProvider>
        </ModulesContext>
      </MemoryRouter>
    </QueryClientProvider>
  )
  return userEvent.setup()
}

const main = () => screen.getByRole("main")
// Read from the page itself: a dialog hides everything else from the roles.
const address = () =>
  document.querySelector('[aria-label="Address"]')?.textContent

describe("Views without an open view", () => {
  it("is a library: a card per view with its level and what it is about", async () => {
    server()
    at()
    const cards = await within(main()).findAllByRole("listitem")
    expect(
      cards.map((c) => within(c).getByRole("heading").textContent)
    ).toEqual(["Online Store: containers", "Order Service: components"])
    expect(cards[0].textContent).toContain("Container diagram · Online Store")
    expect(cards[1].textContent).toContain(
      "Component diagram · Online Store / Order Service"
    )
    expect(within(cards[0]).getByRole("link").getAttribute("href")).toContain(
      `?view=${shop.detail.id}`
    )
    // The picture of a view is drawn from its cards once it is read; an empty one says so.
    await waitFor(() =>
      expect(cards[0].querySelectorAll("svg rect").length).toBeGreaterThan(
        shop.detail.elements.length - 1
      )
    )
    expect(
      await within(cards[1]).findByText("Nothing on this view yet")
    ).toBeTruthy()
    expect(within(main()).getByText("Acme Corp / Architecture")).toBeTruthy()
  })

  it("narrows the cards to one C4 level, and says when a level has none", async () => {
    server()
    const user = at()
    await within(main()).findAllByRole("listitem")
    const levels = within(main()).getByRole("group", { name: "C4 level" })
    expect(
      within(levels).getByRole("button", { name: /All levels/ }).textContent
    ).toBe("All levels2")
    await user.click(
      within(levels).getByRole("button", { name: /Component diagram/ })
    )
    expect(within(main()).getAllByRole("listitem")).toHaveLength(1)
    await user.click(
      within(levels).getByRole("button", { name: /System landscape/ })
    )
    expect(within(main()).getByText("No system landscape yet.")).toBeTruthy()
  })

  it("says so when the workspace has no views, and offers the first", async () => {
    server([])
    const user = at()
    expect(
      await within(main()).findByText("This workspace has no views yet.")
    ).toBeTruthy()
    await user.click(
      within(main()).getAllByRole("button", { name: "New view" })[0]
    )
    expect(await screen.findByRole("dialog")).toBeTruthy()
    expect(address()).toBe("?new=container")
  })

  it("creates a view through the dialog and opens it", async () => {
    const changes = server()
    const user = at("?new=system_landscape")
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByLabelText("Name")).toHaveProperty(
      "value",
      "System landscape"
    )
    await user.click(
      within(dialog).getByRole("button", { name: "Create view" })
    )
    await waitFor(() => expect(address()).toBe("?view=made"))
    expect(changes).toEqual(["POST /api/workspaces/acme/views"])
  })

  it("leaves the dialog by Cancel with nothing created", async () => {
    const changes = server()
    const user = at(`?view=${shop.detail.id}&new=component`)
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    // The view that was open behind the dialog stays open.
    await waitFor(() => expect(address()).toBe(`?view=${shop.detail.id}`))
    expect(changes).toEqual([])
  })
})

describe("the list of views beside the main area", () => {
  it("folds away and comes back, and the open view stays open", async () => {
    server()
    const user = at(`?view=${shop.detail.id}`)
    await screen.findByRole("heading", { name: "Online Store: containers" })
    const list = () => screen.queryByRole("navigation", { name: "Views" })
    expect(list()).not.toBeNull()
    await user.click(
      screen.getByRole("button", { name: "Hide the list of views" })
    )
    expect(list()).toBeNull()
    expect(address()).toBe(`?view=${shop.detail.id}`)
    await user.click(
      screen.getByRole("button", { name: "Show the list of views" })
    )
    expect(list()).not.toBeNull()
  })

  it("comes back from the library too", async () => {
    server()
    const user = at()
    await within(main()).findAllByRole("listitem")
    await user.click(
      screen.getByRole("button", { name: "Hide the list of views" })
    )
    await user.click(
      within(main()).getByRole("button", { name: "Show the list of views" })
    )
    expect(screen.getByRole("navigation", { name: "Views" })).toBeTruthy()
  })

  it("hides with the top bar and the rail in focus, and all return", async () => {
    server()
    const user = at(`?view=${shop.detail.id}`)
    await screen.findByRole("heading", { name: "Online Store: containers" })
    await user.click(
      screen.getByRole("button", { name: "Focus on the diagram" })
    )
    expect(screen.queryByRole("navigation", { name: "Modules" })).toBeNull()
    expect(screen.queryByRole("navigation", { name: "Views" })).toBeNull()
    expect(screen.queryByRole("button", { name: "MCP" })).toBeNull()
    await user.click(screen.getByRole("button", { name: "Leave focus" }))
    expect(screen.getByRole("navigation", { name: "Modules" })).toBeTruthy()
    expect(screen.getByRole("navigation", { name: "Views" })).toBeTruthy()
  })

  it("starts a new view, and deletes one after asking", async () => {
    const changes = server()
    const user = at(`?view=${shop.detail.id}`)
    const list = await screen.findByRole("navigation", { name: "Views" })
    await user.click(
      within(list).getByRole("button", {
        name: "Delete Online Store: containers",
      })
    )
    const ask = await screen.findByRole("alertdialog")
    expect(ask.textContent).toContain("The model is not changed.")
    await user.click(within(ask).getByRole("button", { name: "Delete" }))
    // The open view was the one that went: the library shows.
    await waitFor(() => expect(address()).toBe(""))
    expect(changes).toEqual([
      `DELETE /api/workspaces/acme/views/${shop.detail.id}`,
    ])
    await user.click(screen.getAllByRole("button", { name: "New view" })[0])
    expect(await screen.findByRole("dialog")).toBeTruthy()
  })
})

describe("Views at an address that leads nowhere", () => {
  it("says that the view is not there", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/views/gone")
          ? new Response(
              JSON.stringify({ status: 404, code: "not_found", detail: "x" }),
              { status: 404, headers: { "Content-Type": "application/json" } }
            )
          : new Response(
              JSON.stringify(
                url.endsWith("/model")
                  ? shop.model
                  : {
                      ...ABOUT,
                      items: [],
                      total: 0,
                      page: 1,
                      size: 200,
                      name: "Acme",
                    }
              ),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
      )
    )
    at("?view=gone")
    expect(
      await screen.findByText(
        "This view is not in the workspace. It may have been deleted."
      )
    ).toBeTruthy()
  })
})
