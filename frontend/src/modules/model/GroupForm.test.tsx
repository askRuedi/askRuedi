import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { Group, Model } from "@/api/types"
import { GroupForm } from "./GroupForm"
import { bookshop, group, grouped } from "./testModel"

const nothing = () => {}

function render(model: Model, existing?: Group, parent?: string) {
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <GroupForm
          workspace="acme"
          model={model}
          group={existing}
          parent={parent}
          onCreated={nothing}
          onDeleted={nothing}
          onCancel={nothing}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

/** The checked radio's label, from the picker. */
const chosen = (html: string) =>
  html.match(
    /<input[^>]*checked[^>]*>(?:<span[^>]*>(?:<svg.*?<\/svg>)?<\/span>)<span class="sr-only">([^<]+)</
  )?.[1]

describe("the group form", () => {
  const { model, store, web } = bookshop()

  it("shows a group's colour as chosen, and its members", () => {
    const backend: Group = { ...group("Backend", store), colour: "violet" }
    const html = render(grouped(model, backend, web), backend)
    expect(chosen(html)).toBe("Violet")
    expect(html).toContain("The containers of")
    expect(html).toContain(">Web App<")
  })

  it("has the workspace's colour chosen for a group without one, and for a new group", () => {
    const sales = group("Sales")
    expect(chosen(render({ ...model, groups: [sales] }, sales))).toBe(
      "The workspace&#x27;s colour"
    )
    const fresh = render(model, undefined, store.id)
    expect(chosen(fresh)).toBe("The workspace&#x27;s colour")
    expect(fresh).toContain("New group")
  })
})
