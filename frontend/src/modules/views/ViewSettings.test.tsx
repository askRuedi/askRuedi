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

import { containerView } from "./testViews"
import { ViewSettings } from "./ViewSettings"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** A server that answers the next change with a status and a body, and remembers the calls. */
function answering(...answers: [number, unknown][]) {
  const calls: { method: string; body: unknown }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET"
      calls.push({
        method,
        body: typeof init.body === "string" ? JSON.parse(init.body) : null,
      })
      const [status, body] =
        method === "GET" ? [200, { items: [] }] : (answers.shift() ?? [200, {}])
      return new Response(status === 204 ? null : JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      })
    })
  )
  return calls
}

const { model, detail } = containerView()

function open() {
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ViewSettings
        workspace="acme"
        model={model}
        view={{ ...detail, description: "What the store is made of" }}
        onClose={onClose}
        onDeleted={onDeleted}
      />
    </QueryClientProvider>
  )
  return { onClose, onDeleted }
}

const apply = () => screen.getByRole("button", { name: "Apply" })

describe("the settings of a view", () => {
  it("show its level and scope as text, and its name and description to change", () => {
    open()
    expect(screen.getByText("Container diagram")).toBeTruthy()
    expect(screen.getByText("Online Store")).toBeTruthy()
    expect(screen.getByLabelText("Name")).toHaveProperty(
      "value",
      "Online Store: containers"
    )
    expect(screen.getByLabelText("Description")).toHaveProperty(
      "value",
      "What the store is made of"
    )
  })

  it("have nothing to apply until something is changed", () => {
    open()
    expect(apply()).toHaveProperty("disabled", true)
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Store, inside" },
    })
    expect(apply()).toHaveProperty("disabled", false)
  })

  it("are left by Cancel, whatever was typed", () => {
    const { onClose } = open()
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Typed and dropped" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it("keep deleting apart from the fields, and ask before it", () => {
    open()
    const danger = screen.getByRole("region", { name: "Danger zone" })
    expect(danger.textContent).toContain(
      "Deletes this view, not its model elements."
    )
    fireEvent.click(screen.getByRole("button", { name: "Delete view…" }))
    expect(
      screen.getByText('Delete view "Online Store: containers"?')
    ).toBeTruthy()
    expect(screen.getByText(/The model is not changed/)).toBeTruthy()
  })

  it("stores name and description with Apply, and closes", async () => {
    const calls = answering([200, { ...detail, name: "Store, inside" }])
    const { onClose } = open()
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Store, inside" },
    })
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "" },
    })
    fireEvent.click(apply())
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(calls.find((c) => c.method === "PUT")?.body).toEqual({
      name: "Store, inside",
      description: null,
      version: detail.version,
    })
  })

  it("shows what the server says about a field, and stays open", async () => {
    answering([
      409,
      {
        status: 409,
        code: "name_taken",
        detail: "taken",
        errors: [{ field: "name", message: "is already used by another view" }],
      },
    ])
    const { onClose } = open()
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Taken" },
    })
    fireEvent.click(apply())
    expect(
      await screen.findByText(/is already used by another view/)
    ).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it("offers to reload when the view was changed elsewhere, and fills in what is there now", async () => {
    answering([
      409,
      {
        status: 409,
        code: "stale_version",
        detail: "stale",
        current: { ...detail, name: "Renamed elsewhere", version: 7 },
      },
    ])
    open()
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Mine" },
    })
    fireEvent.click(apply())
    expect(
      await screen.findByText(/This view was changed elsewhere/)
    ).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Reload" }))
    await waitFor(() =>
      expect(screen.getByLabelText("Name")).toHaveProperty(
        "value",
        "Renamed elsewhere"
      )
    )
    expect(screen.queryByText(/changed elsewhere/)).toBeNull()
  })

  it("says so when the change could not be stored for another reason", async () => {
    answering([500, { status: 500, code: "internal", detail: "It broke." }])
    open()
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Mine" },
    })
    fireEvent.click(apply())
    expect(await screen.findByText("It broke.")).toBeTruthy()
  })

  it("deletes the view once confirmed, and tells its owner", async () => {
    const calls = answering([204, null])
    const { onDeleted } = open()
    fireEvent.click(screen.getByRole("button", { name: "Delete view…" }))
    fireEvent.click(screen.getByRole("button", { name: "Delete" }))
    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce())
    expect(calls.some((c) => c.method === "DELETE")).toBe(true)
  })
})
