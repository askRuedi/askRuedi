// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { containerView } from "./testViews"
import { ImportDialog } from "./Transfer"
import { viewFile } from "./viewFile"

afterEach(cleanup)

const { model, detail } = containerView()

function open(error?: string) {
  const calls = { onImport: vi.fn(), onClose: vi.fn() }
  render(
    <ImportDialog view={detail} pending={false} error={error} {...calls} />
  )
  return calls
}

const confirm = () => screen.getByRole("button", { name: "Import" })
/** Chooses a file with this text in the dialog's file field. */
function choose(name: string, text: string) {
  const file = new File([text], name, { type: "application/json" })
  // jsdom's File has no text() of its own in every version.
  Object.defineProperty(file, "text", { value: async () => text })
  fireEvent.change(screen.getByLabelText("JSON file"), {
    target: { files: [file] },
  })
}

describe("the dialog that imports a view", () => {
  it("names the diagram it imports into, takes JSON only and waits for a file", () => {
    open()
    expect(screen.getByText("Online Store: containers")).toBeTruthy()
    expect(screen.getByLabelText("JSON file").getAttribute("accept")).toBe(
      ".json,application/json"
    )
    expect(
      screen.getByText("Review the selected file before importing.")
    ).toBeTruthy()
    expect(confirm()).toHaveProperty("disabled", true)
  })

  it("says what the chosen file would do before anything is imported", async () => {
    const { onImport } = open()
    choose("store.json", JSON.stringify(viewFile(detail, model)))
    await waitFor(() => expect(confirm()).toHaveProperty("disabled", false))
    expect(screen.getByText("store.json")).toBeTruthy()
    expect(screen.getByText(/Replaces the layout of this diagram/)).toBeTruthy()
    expect(
      screen.getByText("Name, description and the model are not changed.")
    ).toBeTruthy()
    expect(onImport).not.toHaveBeenCalled()

    fireEvent.click(confirm())
    expect(onImport).toHaveBeenCalledOnce()
    expect(onImport.mock.calls[0][1]).toBe("store.json")
    expect(onImport.mock.calls[0][0].layout.elements).toHaveLength(
      detail.elements.length
    )
  })

  it("refuses a file that is no exported view, and says why", async () => {
    const { onImport } = open()
    choose("notes.json", '{"hello":"world"}')
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "notes.json cannot be imported. This JSON file is not a view exported from askRuedi."
      )
    )
    expect(confirm()).toHaveProperty("disabled", true)
    expect(onImport).not.toHaveBeenCalled()
  })

  it("is left by Cancel with nothing imported", () => {
    const { onClose, onImport } = open()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(onImport).not.toHaveBeenCalled()
  })

  it("says so when the server refused the import, and stays open", async () => {
    open("elements[0].element: A container diagram cannot show a component.")
    choose("store.json", JSON.stringify(viewFile(detail, model)))
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "The import failed and nothing was changed."
      )
    )
  })
})
