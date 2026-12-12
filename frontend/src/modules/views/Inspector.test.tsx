// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ModulesContext } from "@/shell/ModulesContext"
import { modelModule } from "../model"
import { ElementInView } from "./ElementInView"
import { Inspector } from "./Inspector"
import { containerView } from "./testViews"
import type { OnView } from "./useViews"

afterEach(cleanup)

const { model, detail, web, orders, r2 } = containerView()

/** The panel with the state its owner keeps for it: which model form is open. */
function Open(props: Omit<Parameters<typeof Inspector>[0], "form" | "onForm">) {
  const [form, setForm] = useState<string | null>(null)
  return <Inspector {...props} form={form} onForm={setForm} />
}

function inspect(on: OnView, editing: boolean) {
  const select = vi.fn()
  const onClose = vi.fn()
  const onRemove = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ModulesContext value={[modelModule]}>
          <Open
            workspace="acme"
            view={detail}
            model={model}
            on={on}
            select={select}
            editing={editing}
            onClose={onClose}
            elementActions={(element) => (
              <ElementInView
                view={detail}
                model={model}
                element={element}
                editing={editing}
                zoom={null}
                select={select}
                onRemove={onRemove}
              />
            )}
          />
        </ModulesContext>
      </MemoryRouter>
    </QueryClientProvider>
  )
  return { select, onClose, onRemove }
}

describe("the details of a selected element", () => {
  it("are read-only while viewing: no field, nothing that changes the view or the model", () => {
    inspect({ type: "element", id: web.id }, false)
    expect(screen.getByRole("heading", { name: "Web App" })).toBeTruthy()
    expect(screen.getByText("Container")).toBeTruthy()
    expect(screen.queryAllByRole("textbox")).toEqual([])
    expect(screen.queryByText("Remove from view")).toBeNull()
    expect(screen.queryByText("Edit in the model…")).toBeNull()
    expect(screen.getByRole("link", { name: "Open in Model" })).toBeTruthy()
  })

  it("list the lines that touch it on this view, each leading to its relationship", () => {
    const { select } = inspect({ type: "element", id: web.id }, false)
    fireEvent.click(screen.getByRole("button", { name: /Order Service/ }))
    expect(select).toHaveBeenCalledWith({ type: "relationship", id: r2.id })
    expect(screen.getByText(/Outgoing · places orders/)).toBeTruthy()
    expect(screen.getByText(/Incoming · browses/)).toBeTruthy()
  })

  it("offer, while editing, to take it off the view, said apart from the model", () => {
    const { onRemove } = inspect({ type: "element", id: web.id }, true)
    fireEvent.click(screen.getByRole("button", { name: "Remove from view" }))
    expect(onRemove).toHaveBeenCalledOnce()
    expect(
      screen.getByText(
        /The model element and its\s+relationships are not changed/
      )
    ).toBeTruthy()
  })

  it("open Model's own form only when asked, and say what it changes", () => {
    inspect({ type: "element", id: web.id }, true)
    expect(screen.queryAllByRole("textbox")).toEqual([])
    fireEvent.click(screen.getByRole("button", { name: "Edit in the model…" }))
    expect(screen.getByText("Changes the model, in every view.")).toBeTruthy()
    expect(screen.getByLabelText("Name")).toHaveProperty("value", "Web App")
  })

  it("close without touching the selection", () => {
    const { onClose, select } = inspect({ type: "element", id: web.id }, false)
    fireEvent.click(
      screen.getByRole("button", { name: "Close element details" })
    )
    expect(onClose).toHaveBeenCalledOnce()
    expect(select).not.toHaveBeenCalled()
  })
})

describe("the details of a selected relationship", () => {
  it("name its two ends and say what belongs to the model and what to the view", () => {
    const { select } = inspect({ type: "relationship", id: r2.id }, false)
    expect(screen.getByRole("heading", { name: "places orders" })).toBeTruthy()
    fireEvent.click(
      screen.getByRole("button", { name: "Online Store / Order Service" })
    )
    expect(select).toHaveBeenCalledWith({ type: "element", id: orders.id })
    expect(screen.getByText(/belong to the model/)).toBeTruthy()
    expect(screen.queryByText("Remove from view")).toBeNull()
  })
})

describe("the details panel with nothing selected", () => {
  it("says what to do", () => {
    inspect({ type: "nothing" }, false)
    expect(screen.getByText(/Select an element or a relationship/)).toBeTruthy()
  })
})
