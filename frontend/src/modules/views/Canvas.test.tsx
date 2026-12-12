// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useMemo, useState } from "react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import "@/test/dom"
import type { ViewDetail } from "@/api/types"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ShellLayoutContext } from "@/shell/layout"
import { ModulesContext } from "@/shell/ModulesContext"
import { modelModule } from "../model"
import { Canvas } from "./Canvas"
import { containerView } from "./testViews"
import type { OnView } from "./useViews"
import { viewFile } from "./viewFile"

// The picture is drawn with the browser's canvas, which jsdom has not: what the export
// does with it is tested here, how it looks in viewFile.test.ts.
vi.mock("./svg", () => ({ svgOf: vi.fn(() => "<svg/>") }))

// jsdom lays nothing out: a list that scrolls its chosen entry into view has nothing to do.
Element.prototype.scrollIntoView ??= () => {}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Call = { method: string; url: string; body: unknown }

/**
 * A server that answers every call about the view with the view, changed by `then` when
 * the test says how, and remembers what it was asked.
 */
function server(view: ViewDetail) {
  const calls: Call[] = []
  const state = {
    view,
    /** What the next change answers with; the view as it is when not set. */
    next: null as ViewDetail | null,
    /** The next change is refused with this message. */
    refuse: null as string | null,
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET"
      const body = typeof init.body === "string" ? JSON.parse(init.body) : null
      calls.push({ method, url, body })
      const json = (status: number, data: unknown) =>
        new Response(JSON.stringify(data), {
          status,
          headers: { "Content-Type": "application/json" },
        })
      if (method !== "GET" && state.refuse) {
        const detail = state.refuse
        state.refuse = null
        return json(400, {
          status: 400,
          code: "validation_failed",
          detail,
          errors: [],
        })
      }
      if (url.includes("/views/")) {
        if (method !== "GET" && state.next) {
          state.view = state.next
          state.next = null
        }
        return json(200, state.view)
      }
      return json(200, { items: [state.view], total: 1, page: 1, size: 200 })
    })
  )
  return {
    calls,
    state,
    /** The calls that changed something, as "METHOD path". */
    changes: () =>
      calls
        .filter((c) => c.method !== "GET")
        .map((c) => `${c.method} ${c.url.replace(/^.*\/views\/[^/?]+/, "")}`),
    last: () => calls.filter((c) => c.method !== "GET").at(-1),
  }
}

/** The canvas as the module shows it: the selection kept, the frame's folds kept. */
function Open({ view, on: first }: { view: ViewDetail; on: OnView }) {
  const [on, setOn] = useState(first)
  const [focus, setFocus] = useState(false)
  const [list, setList] = useState(true)
  const { model } = shop
  const shell = useMemo(
    () => ({ list, focus, setList, setFocus }),
    [list, focus]
  )
  return (
    <ShellLayoutContext value={shell}>
      <Canvas
        workspace="acme"
        workspaceName="Acme Corp"
        view={view}
        model={model}
        on={on}
        select={setOn}
        onDeleted={() => {}}
      />
    </ShellLayoutContext>
  )
}

const shop = containerView()

function open(
  on: OnView = { type: "nothing" },
  change: Partial<ViewDetail> = {}
) {
  const view = { ...shop.detail, ...change }
  const api = server(view)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  // The canvas reads the view through its owner: the cache follows the server's answers.
  function Fed() {
    const [shown, setShown] = useState(view)
    client.getQueryCache().subscribe(() => {
      const cached = client.getQueryData<ViewDetail>([
        "workspaces",
        "acme",
        "views",
        "view",
        view.id,
      ])
      if (cached && cached !== shown) queueMicrotask(() => setShown(cached))
    })
    return <Open view={shown} on={on} />
  }
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ModulesContext value={[modelModule]}>
          <TooltipProvider>
            <Fed />
          </TooltipProvider>
        </ModulesContext>
      </MemoryRouter>
    </QueryClientProvider>
  )
  return { ...api, user: userEvent.setup() }
}

const button = (name: string | RegExp) => screen.getByRole("button", { name })
const edit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(button("Edit"))
const status = () => screen.getAllByRole("status")[0].textContent

describe("an open view, read", () => {
  it("says what it is and that it is read-only, and offers nothing that changes it", () => {
    open()
    expect(
      screen.getByRole("heading", { name: "Online Store: containers" })
    ).toBeTruthy()
    expect(
      screen.getByRole("navigation", { name: "Where this view lies" })
        .textContent
    ).toBe("ViewsContainer diagramOnline Store")
    expect(screen.getByText("Read-only")).toBeTruthy()
    expect(screen.getByText("Explore")).toBeTruthy()
    for (const name of [/^Undo/, /^Redo/, "Add element", "Arrange", "Done"]) {
      expect(screen.queryByRole("button", { name })).toBeNull()
    }
    expect(button("View").getAttribute("aria-pressed")).toBe("true")
    expect(document.querySelector(".react-flow.editing")).toBeNull()
  })

  it("draws a card for every element on it", () => {
    open()
    expect(document.querySelectorAll(".react-flow__node-card")).toHaveLength(
      shop.detail.elements.length
    )
  })

  it("finds an element by name and selects it, with a bar of what can be done", async () => {
    const { user } = open()
    await user.click(button("Find element"))
    await user.click(await screen.findByRole("option", { name: /Orders DB/ }))
    const bar = screen.getByRole("toolbar", { name: "Selected: Orders DB" })
    expect(within(bar).getByRole("button", { name: "Details" })).toBeTruthy()
    expect(
      within(bar).queryByRole("button", { name: "Remove from view" })
    ).toBeNull()
  })

  it("opens the details only when asked, and closes them without losing the selection", async () => {
    const { user } = open({ type: "element", id: shop.web.id })
    expect(screen.queryByRole("complementary")).toBeNull()
    await user.click(
      within(screen.getByRole("toolbar", { name: /^Selected/ })).getByRole(
        "button",
        { name: "Details" }
      )
    )
    const panel = screen.getByRole("complementary", { name: "Element details" })
    expect(within(panel).queryByText("Remove from view")).toBeNull()
    await user.click(
      within(panel).getByRole("button", { name: "Close element details" })
    )
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(screen.getByRole("toolbar", { name: /^Selected/ })).toBeTruthy()
  })

  it("lets go of the selection on Escape and on the bar's cross", async () => {
    const { user } = open({ type: "element", id: shop.web.id })
    fireEvent.keyDown(window, { key: "Escape" })
    expect(screen.queryByRole("toolbar", { name: /^Selected/ })).toBeNull()
    cleanup()
    const again = open({ type: "relationship", id: shop.r2.id })
    await again.user.click(button("Clear the selection"))
    expect(screen.queryByRole("toolbar", { name: /^Selected/ })).toBeNull()
    expect(user).toBeTruthy()
  })

  it("names a selected relationship and a line for several, without routing", () => {
    open({ type: "relationship", id: shop.r2.id })
    const bar = screen.getByRole("toolbar", { name: "Selected: places orders" })
    expect(within(bar).queryByRole("button", { name: "Routing" })).toBeNull()
    cleanup()
    const several = {
      ...shop.detail.lines[2],
      id: "derived:a:b",
      relationships: [shop.r3.id, shop.r9.id],
    }
    open(
      { type: "line", id: several.id },
      { lines: [...shop.detail.lines, several] }
    )
    expect(
      screen.getByRole("toolbar", { name: "Selected: 2 relationships" })
    ).toBeTruthy()
  })

  it("switches the legend and the details panel on and off", async () => {
    const { user } = open()
    expect(screen.getByRole("list", { name: "Legend" })).toBeTruthy()
    await user.click(button("Legend"))
    expect(screen.queryByRole("list", { name: "Legend" })).toBeNull()
    await user.click(button("Details"))
    expect(screen.getByText(/Select an element or a relationship/)).toBeTruthy()
    await user.click(button("Details"))
    expect(screen.queryByRole("complementary")).toBeNull()
  })

  it("does not show the notice, whatever the model has changed", () => {
    open({ type: "nothing" }, { pending: { add: [shop.mail.id] } })
    expect(screen.queryByRole("status", { name: "Notice" })).toBeNull()
  })

  it("focuses on the diagram and leaves focus by the same button", async () => {
    const { user } = open()
    await user.click(button("Focus on the diagram"))
    expect(
      screen.queryByRole("navigation", { name: "Where this view lies" })
    ).toBeNull()
    await user.click(button("Leave focus"))
    expect(
      screen.getByRole("navigation", { name: "Where this view lies" })
    ).toBeTruthy()
  })

  it("opens its settings in a dialog that Cancel leaves", async () => {
    const { user, changes } = open()
    await user.click(button("View settings"))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByLabelText("Name")).toHaveProperty(
      "value",
      "Online Store: containers"
    )
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(changes()).toEqual([])
  })

  it("only leads elsewhere from the menu of a card", async () => {
    const { user } = open()
    // The way one level down is offered once the views are known.
    await waitFor(() =>
      expect(
        document.querySelector(".react-flow__node-card button")
      ).not.toBeNull()
    )
    fireEvent.contextMenu(document.querySelector(".react-flow__node-card")!)
    const items = (await screen.findAllByRole("menuitem")).map(
      (i) => i.textContent
    )
    expect(items).toEqual(["Open in Model", "Components", "Copy reference"])
    await user.keyboard("{Escape}")
  })
})

describe("an open view, edited", () => {
  it("is entered on purpose and left with Done", async () => {
    const { user } = open()
    await edit(user)
    expect(button("Edit").getAttribute("aria-pressed")).toBe("true")
    expect(status()).toBe("Saved")
    expect(screen.queryByText("Read-only")).toBeNull()
    expect(document.querySelector(".react-flow.editing")).not.toBeNull()
    expect(button(/^Undo/).getAttribute("aria-disabled")).toBe("true")
    expect(button(/^Redo/).getAttribute("aria-disabled")).toBe("true")
    await user.click(button("Done"))
    expect(screen.getByText("Read-only")).toBeTruthy()
  })

  it("arranges in one step that undo takes back and redo does again", async () => {
    const { user, state, changes, last } = open()
    const before = shop.detail.elements.map(({ element, x, y }) => ({
      element,
      x,
      y,
    }))
    await edit(user)
    state.next = {
      ...shop.detail,
      elements: shop.detail.elements.map((e) => ({ ...e, y: e.y + 300 })),
    }
    await user.click(button("Arrange"))
    await waitFor(() => expect(status()).toBe("Saved · 1 change"))
    expect(changes()).toEqual(["POST /arrange"])
    expect(button("Undo: Arrange").getAttribute("aria-disabled")).toBe("false")

    state.next = shop.detail
    await user.click(button("Undo: Arrange"))
    await waitFor(() => expect(status()).toBe("Saved"))
    expect(changes().at(-1)).toBe("PUT /layout")
    expect((last()!.body as { elements: unknown }).elements).toEqual(before)

    // Redo, by the keyboard; then undo and redo again the other ways.
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(status()).toBe("Saved · 1 change"))
    fireEvent.keyDown(window, { key: "z", metaKey: true })
    await waitFor(() => expect(status()).toBe("Saved"))
    fireEvent.keyDown(window, { key: "y", ctrlKey: true })
    await waitFor(() => expect(status()).toBe("Saved · 1 change"))
    expect(changes().filter((c) => c === "PUT /layout")).toHaveLength(4)
  })

  it("leaves the shortcuts alone while something is typed", async () => {
    const { user, changes } = open()
    await edit(user)
    await user.click(button("Add element"))
    const search = screen.getByLabelText("Search eligible elements")
    fireEvent.keyDown(search, { key: "z", ctrlKey: true })
    fireEvent.keyDown(search, { key: "Escape" })
    expect(changes()).toEqual([])
    expect(
      screen.getByRole("complementary", { name: "Add element" })
    ).toBeTruthy()
  })

  it("adds an element from the picker, which the notice leads to", async () => {
    const { user, state, changes, last } = open(
      { type: "nothing" },
      { pending: { add: [shop.mail.id] } }
    )
    await edit(user)
    const notice = screen.getByRole("status", { name: "Notice" })
    expect(notice.textContent).toContain("1 element not shown")
    await user.click(within(notice).getByRole("button", { name: "Review" }))
    const picker = screen.getByRole("complementary", { name: "Add element" })
    state.next = {
      ...shop.detail,
      elements: [
        ...shop.detail.elements,
        { element: shop.mail.id, x: 0, y: 900 },
      ],
    }
    await user.click(
      within(picker).getByRole("button", { name: "Add Mail Service" })
    )
    await waitFor(() => expect(status()).toBe("Saved · 1 change"))
    expect(changes()).toEqual(["PUT /elements"])
    expect(last()!.body).toEqual({ elements: [{ element: shop.mail.id }] })
    expect(button("Undo: Add element")).toBeTruthy()
  })

  it("stops a suggestion, or takes them all, through the notice's decisions", async () => {
    const { user, last } = open(
      { type: "nothing" },
      { pending: { add: [shop.mail.id, shop.support.id] } }
    )
    await edit(user)
    await user.click(button("Add element"))
    await user.click(button("Add all 2"))
    await waitFor(() => expect(last()?.body).toEqual({ add: "accept" }))
    await user.click(button("Don’t suggest again"))
    await waitFor(() => expect(last()?.body).toEqual({ add: "dismiss" }))
  })

  it("puts the notice away until the model changes again", async () => {
    const { user } = open(
      { type: "nothing" },
      { pending: { add: [shop.mail.id], remove: [shop.web.id] } }
    )
    await edit(user)
    const notice = screen.getByRole("status", { name: "Notice" })
    expect(notice.textContent).toContain("1 element no longer fits")
    await user.click(
      within(notice).getAllByRole("button", { name: "Review" })[1]
    )
    expect(
      await screen.findByText(/Web App no longer fits this view/)
    ).toBeTruthy()
    await user.keyboard("{Escape}")
    await user.click(button("Dismiss the notice"))
    expect(screen.queryByRole("status", { name: "Notice" })).toBeNull()
  })

  it("takes a selected card off the view, from the bar, as a step", async () => {
    const { user, state, changes } = open({ type: "element", id: shop.web.id })
    await edit(user)
    state.next = {
      ...shop.detail,
      elements: shop.detail.elements.filter((e) => e.element !== shop.web.id),
    }
    await user.click(button("Remove from view"))
    await waitFor(() => expect(status()).toBe("Saved · 1 change"))
    expect(changes()[0]).toMatch(/^DELETE \/elements\?ids=/)
    // The card is gone, and so is the selection of it.
    expect(screen.queryByRole("toolbar", { name: /^Selected/ })).toBeNull()
    expect(button("Undo: Remove from view")).toBeTruthy()
  })

  it("says so when the server refuses a change, and that it was not saved", async () => {
    const { user, state } = open({ type: "element", id: shop.web.id })
    await edit(user)
    state.refuse = "Web App cannot go."
    await user.click(button("Remove from view"))
    expect(await screen.findByText("Web App cannot go.")).toBeTruthy()
    expect(status()).toBe("Last change not saved")
    await user.click(button("Dismiss"))
    expect(screen.queryByText("Web App cannot go.")).toBeNull()
    expect(status()).toBe("Saved")
  })

  it("keeps the scope of a system context on it, and says why", async () => {
    const { user, state } = open(
      { type: "element", id: shop.web.id },
      { kind: "system_context", scope: shop.store.id }
    )
    await edit(user)
    // Several cards selected on the canvas, the scope among them, and Delete pressed.
    state.refuse = "ids: cannot include the scope"
    fireEvent.contextMenu(document.querySelector(".react-flow__node-card")!)
    await user.click(
      await screen.findByRole("menuitem", { name: "Remove from view" })
    )
    expect(await screen.findByRole("alert")).toBeTruthy()
  })

  it("offers the routing of a selected relationship and stores the choice as a step", async () => {
    const { user, state, last } = open({
      type: "relationship",
      id: shop.r2.id,
    })
    await edit(user)
    const routed = {
      ...shop.detail,
      lines: shop.detail.lines.map((l) =>
        l.id === shop.r2.id ? { ...l, routing: "straight" as const } : l
      ),
    }
    state.next = routed
    await user.click(button("Routing"))
    await user.click(await screen.findByRole("menuitem", { name: /^Straight/ }))
    await waitFor(() => expect(status()).toBe("Saved · 1 change"))
    expect(last()!.url).toContain(`/relationships/${shop.r2.id}`)
    expect(last()!.body).toMatchObject({
      routing: "straight",
      sourceSide: null,
    })
    expect(button("Undo: Change routing")).toBeTruthy()

    // In the panel the same choice is shown, and the reset puts everything back.
    await user.click(
      within(screen.getByRole("toolbar", { name: /^Selected/ })).getByRole(
        "button",
        { name: "Details" }
      )
    )
    const panel = screen.getByRole("complementary", {
      name: "Relationship details",
    })
    expect(
      within(panel)
        .getByRole("radio", { name: "Straight" })
        .getAttribute("aria-checked")
    ).toBe("true")
    state.next = shop.detail
    await user.click(
      within(panel).getByRole("button", { name: "Reset routing" })
    )
    await waitFor(() => expect(status()).toBe("Saved · 2 changes"))
    expect(last()!.body).toEqual({
      sourceSide: null,
      sourceAt: null,
      targetSide: null,
      targetAt: null,
      routing: null,
    })
  })

  it("offers more from the menus: to connect, to remove, to delete from the model", async () => {
    const { user } = open()
    await edit(user)
    fireEvent.contextMenu(document.querySelector(".react-flow__node-card")!)
    expect(
      (await screen.findAllByRole("menuitem")).map((i) => i.textContent)
    ).toEqual([
      "Open in Model",
      "Components",
      "Connect",
      "Copy reference",
      "Remove from view",
    ])
    await user.click(screen.getByRole("menuitem", { name: "Connect" }))
    expect(screen.getByText(/^Connect: .*Click the target\.$/)).toBeTruthy()
    // Escape ends the wait for a target.
    fireEvent.keyDown(window, { key: "Escape" })
    await waitFor(() =>
      expect(screen.queryByText(/Click the target/)).toBeNull()
    )
  })

  it("selects a card that is clicked, and nothing on a click beside the cards", async () => {
    const { user } = open()
    await edit(user)
    const card = document.querySelector<HTMLElement>(".react-flow__node-card")!
    // With the pan tool cards do not drag: a drag is more than jsdom can follow.
    await user.click(button("Pan"))
    fireEvent.click(card)
    expect(screen.getByRole("toolbar", { name: /^Selected/ })).toBeTruthy()
    fireEvent.click(document.querySelector<HTMLElement>(".react-flow__pane")!)
    expect(screen.queryByRole("toolbar", { name: /^Selected/ })).toBeNull()
  })

  it("changes the tool a drag on the canvas has", async () => {
    const { user } = open()
    await edit(user)
    expect(button("Select").getAttribute("aria-pressed")).toBe("true")
    await user.click(button("Pan"))
    expect(button("Pan").getAttribute("aria-pressed")).toBe("true")
    expect(button("Select").getAttribute("aria-pressed")).toBe("false")
  })
})

describe("the transfer of an open view", () => {
  /** Catches what is handed to the browser to save. */
  function downloads() {
    const saved: string[] = []
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: () => "blob:x",
      revokeObjectURL: () => {},
    })
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      saved.push(this.download)
    })
    return saved
  }

  it("exports the diagram as JSON and as a picture, and changes nothing", async () => {
    const saved = downloads()
    const { user, changes } = open()
    for (const [item, file] of [
      ["Export JSON", "online-store-containers.json"],
      ["Export SVG", "online-store-containers.svg"],
    ]) {
      await user.click(button("Import / export"))
      await user.click(await screen.findByRole("menuitem", { name: item }))
      expect(await screen.findByText(`Exported ${file}`)).toBeTruthy()
    }
    expect(saved).toEqual([
      "online-store-containers.json",
      "online-store-containers.svg",
    ])
    expect(changes()).toEqual([])
  })

  it("offers one import and three exports, and no other format", async () => {
    const { user } = open()
    await user.click(button("Import / export"))
    expect(
      (await screen.findAllByRole("menuitem")).map((i) => i.textContent)
    ).toEqual(["Import JSON…", "Export JSON", "Export SVG", "Export PNG"])
  })

  it("says so when a picture cannot be made", async () => {
    downloads()
    const { user } = open()
    await user.click(button("Import / export"))
    // jsdom draws no pictures: the PNG cannot be made here.
    await user.click(
      await screen.findByRole("menuitem", { name: "Export PNG" })
    )
    expect(await screen.findByText(/The PNG export failed/)).toBeTruthy()
  })

  it("imports a chosen file once confirmed, in View mode, and says so", async () => {
    const { user, changes, last } = open()
    await user.click(button("Import / export"))
    await user.click(
      await screen.findByRole("menuitem", { name: "Import JSON…" })
    )
    const dialog = screen.getByRole("dialog")
    const text = JSON.stringify(viewFile(shop.detail, shop.model))
    const file = new File([text], "store.json", { type: "application/json" })
    Object.defineProperty(file, "text", { value: async () => text })
    fireEvent.change(within(dialog).getByLabelText("JSON file"), {
      target: { files: [file] },
    })
    const confirm = within(dialog).getByRole("button", { name: "Import" })
    await waitFor(() => expect(confirm).toHaveProperty("disabled", false))
    expect(changes()).toEqual([])
    await user.click(confirm)
    expect(
      await screen.findByText("Imported the layout from store.json")
    ).toBeTruthy()
    expect(changes()).toEqual(["PUT /layout"])
    expect((last()!.body as { elements: unknown[] }).elements).toHaveLength(
      shop.detail.elements.length
    )
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByText("Read-only")).toBeTruthy()
  })

  it("keeps the dialog open when the server refuses the import", async () => {
    const { user, state } = open()
    await user.click(button("Import / export"))
    await user.click(
      await screen.findByRole("menuitem", { name: "Import JSON…" })
    )
    const dialog = screen.getByRole("dialog")
    const text = JSON.stringify(viewFile(shop.detail, shop.model))
    const file = new File([text], "store.json", { type: "application/json" })
    Object.defineProperty(file, "text", { value: async () => text })
    fireEvent.change(within(dialog).getByLabelText("JSON file"), {
      target: { files: [file] },
    })
    const confirm = within(dialog).getByRole("button", { name: "Import" })
    await waitFor(() => expect(confirm).toHaveProperty("disabled", false))
    state.refuse = "A container diagram cannot show a component."
    await user.click(confirm)
    expect(
      await within(dialog).findByText(
        /The import failed and nothing was changed/
      )
    ).toBeTruthy()
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})
