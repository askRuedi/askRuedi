// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { containerView } from "./testViews"
import { ViewSettings } from "./ViewSettings"

afterEach(cleanup)

const { model, detail } = containerView()

function open() {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ViewSettings
        workspace="acme"
        model={model}
        view={{ ...detail, description: "What the store is made of" }}
        onClose={onClose}
        onDeleted={vi.fn()}
      />
    </QueryClientProvider>
  )
  return { onClose }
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
})
