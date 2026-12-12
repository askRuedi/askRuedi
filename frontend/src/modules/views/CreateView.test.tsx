// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CreateView } from "./CreateView"
import { shop } from "./testViews"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const { model, store } = shop()

function open(defaults: Parameters<typeof CreateView>[0]["defaults"]) {
  const onCancel = vi.fn()
  const onCreated = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreateView
        workspace="acme"
        model={model}
        defaults={defaults}
        onCreated={onCreated}
        onCancel={onCancel}
      />
    </QueryClientProvider>
  )
  return { onCancel, onCreated }
}

const create = () => screen.getByRole("button", { name: "Create view" })

describe("the dialog of a new view", () => {
  it("offers the four C4 levels, with the one it was opened for chosen", () => {
    open({ kind: "container" })
    const levels = screen.getAllByRole("radio")
    expect(levels.map((l) => l.textContent)).toEqual([
      expect.stringContaining("System landscape"),
      expect.stringContaining("System context"),
      expect.stringContaining("Container diagram"),
      expect.stringContaining("Component diagram"),
    ])
    expect(
      levels.filter((l) => l.getAttribute("aria-checked") === "true")
    ).toHaveLength(1)
    expect(levels[2].getAttribute("aria-checked")).toBe("true")
  })

  it("asks for a scope only where the level has one, and waits for it", () => {
    open({ kind: "container" })
    expect(screen.getByText("Scope")).toBeTruthy()
    expect(create()).toHaveProperty("disabled", true)

    fireEvent.click(screen.getByRole("radio", { name: /System landscape/ }))
    expect(screen.queryByText("Scope")).toBeNull()
    expect(screen.getByLabelText("Name")).toHaveProperty(
      "value",
      "System landscape"
    )
    expect(create()).toHaveProperty("disabled", false)
  })

  it("names the view after the scope it was started from", () => {
    open({ kind: "container", scope: store.id })
    expect(screen.getByLabelText("Name")).toHaveProperty(
      "value",
      "Online Store: containers"
    )
    expect(create()).toHaveProperty("disabled", false)
  })

  it("is left by Cancel without creating anything", () => {
    const { onCancel } = open({ kind: "component" })
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it("creates the view it describes, and hands it on", async () => {
    const sent: unknown[] = []
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit = {}) => {
        if (init.method === "POST") sent.push(JSON.parse(init.body as string))
        return new Response(JSON.stringify({ id: "made", name: "Made" }), {
          status: init.method === "POST" ? 201 : 200,
          headers: { "Content-Type": "application/json" },
        })
      })
    )
    const { onCreated } = open({ kind: "container", scope: store.id })
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Store, inside" },
    })
    fireEvent.click(create())
    await waitFor(() => expect(onCreated).toHaveBeenCalledOnce())
    expect(sent).toEqual([
      {
        kind: "container",
        scope: store.id,
        name: "Store, inside",
        description: null,
      },
    ])
  })

  it("lets go of a scope that does not fit the level chosen next", () => {
    open({ kind: "container", scope: store.id })
    // A component diagram is about a container, not about a software system.
    fireEvent.click(screen.getByRole("radio", { name: /Component diagram/ }))
    expect(create()).toHaveProperty("disabled", true)
    // A system context is about a software system too: back there, nothing is kept either.
    fireEvent.click(screen.getByRole("radio", { name: /System context/ }))
    expect(screen.getByLabelText("Name")).toHaveProperty("value", "")
  })

  it("shows why the server refused, beside the field or below", async () => {
    const refuse = (body: unknown) =>
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(JSON.stringify(body), {
              status: 409,
              headers: { "Content-Type": "application/json" },
            })
        )
      )
    refuse({
      status: 409,
      code: "name_taken",
      detail: "taken",
      errors: [{ field: "name", message: "is already used by another view" }],
    })
    open({ kind: "system_landscape" })
    fireEvent.click(create())
    expect(
      await screen.findByText(/is already used by another view/)
    ).toBeTruthy()
    refuse({ status: 409, code: "conflict", detail: "Not now." })
    fireEvent.click(create())
    expect(await screen.findByText("Not now.")).toBeTruthy()
  })
})
