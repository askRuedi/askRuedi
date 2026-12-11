// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CreateView } from "./CreateView"
import { shop } from "./testViews"

afterEach(cleanup)

const { model, store } = shop()

function open(defaults: Parameters<typeof CreateView>[0]["defaults"]) {
  const onCancel = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreateView
        workspace="acme"
        model={model}
        defaults={defaults}
        onCreated={vi.fn()}
        onCancel={onCancel}
      />
    </QueryClientProvider>
  )
  return { onCancel }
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
})
