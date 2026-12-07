import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { ViewDetail } from "@/api/types"
import { removableFromView, ViewDetails } from "./ViewDetails"
import { containerView, view } from "./testViews"
import type { OnView } from "./useViews"

const nothing = () => {}
const s = containerView()
const { model, detail } = s

function render(on: OnView, shown: ViewDetail = detail) {
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ViewDetails
          workspace="acme"
          view={shown}
          model={model}
          on={on}
          select={nothing}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

/** The view's address with something selected, as the browser would read it. */
const viewAddress = (on: string) => `/w/acme/views?view=${detail.id}&amp;${on}`

describe("the details of a selected card", () => {
  const html = render({ type: "element", id: s.web.id })

  it("starts with the strip", () => {
    expect(html).toContain("In this view")
    expect(html).toContain("Remove from view")
    expect(html).toContain("Open in Model")
    expect(html).toContain(`href="/w/acme/model?element=${s.web.id}"`)
  })

  it("shows Model's form for the element, without Delete", () => {
    expect(html).toContain('value="Web App"')
    expect(html).toContain(">Save<")
    expect(html).not.toContain(">Delete<")
    expect(html).not.toContain(">Cancel<")
  })

  it("keeps the open view in the links to relationships", () => {
    expect(html).toContain(`href="${viewAddress(`relationship=${s.r1.id}`)}"`)
    expect(html).toContain(`href="${viewAddress(`relationship=${s.r2.id}`)}"`)
    expect(html).toContain(
      `href="${viewAddress(`new=relationship&amp;source=${s.web.id}`)}"`
    )
    expect(html).not.toContain(`href="/?`)
  })
})

describe("what can be removed from a view", () => {
  it("is a card that is not the scope of a system context", () => {
    expect(removableFromView(detail, s.web.id)).toBe(true)
  })

  it("is not a frame: it is not a card on the view", () => {
    expect(removableFromView(detail, s.store.id)).toBe(false)
    expect(render({ type: "element", id: s.store.id })).not.toContain(
      "Remove from view"
    )
    expect(render({ type: "element", id: s.store.id })).toContain(
      "Open in Model"
    )
  })

  it("is not the scope of a system context, which the server refuses", () => {
    const context: ViewDetail = {
      ...view("system_context", "Online Store in context", s.store),
      cardWidth: 240,
      cardHeight: 128,
      elements: [s.store, s.shopper].map((e, i) => ({
        element: e.id,
        x: i * 300,
        y: 0,
      })),
      lines: [],
      pending: { add: [], remove: [], conflicts: [] },
    }
    expect(removableFromView(context, s.store.id)).toBe(false)
    expect(removableFromView(context, s.shopper.id)).toBe(true)
    expect(render({ type: "element", id: s.store.id }, context)).not.toContain(
      "Remove from view"
    )
  })
})

describe("the details of a selected relationship", () => {
  it("is Model's form for it", () => {
    const html = render({ type: "relationship", id: s.r2.id })
    expect(html).toContain("Relationship")
    expect(html).toContain("places orders")
    expect(html).toContain(">Delete<")
    expect(html).not.toContain("In this view")
  })
})

describe("the details of a derived line", () => {
  const line = detail.lines.find(
    (l) => l.derived && l.relationships.length > 0
  )!
  const html = render({ type: "line", id: line.id })

  it("names its ends and what it stands for", () => {
    expect(html).toContain("Order Service → Orders DB")
    expect(html).toContain("This line stands for 1 relationship.")
  })

  it("lists every relationship as a link that keeps the view", () => {
    const two: ViewDetail = {
      ...detail,
      lines: [
        {
          ...line,
          source: s.orders.id,
          target: s.provider.id,
          relationships: [s.r4.id, s.r8.id],
        },
      ],
    }
    const several = render({ type: "line", id: line.id }, two)
    expect(several).toContain("Order Service → Payment Provider")
    expect(several).toContain("This line stands for 2 relationships.")
    expect(several).toContain("Payment Client → Payment Provider")
    expect(several).toContain("takes payments via")
    expect(several).toContain("Checkout Controller → Payment Client")
    expect(several).toContain("delegates to")
    expect(several).toContain(
      `href="${viewAddress(`relationship=${s.r4.id}`)}"`
    )
    expect(several).toContain(
      `href="${viewAddress(`relationship=${s.r8.id}`)}"`
    )
  })

  it("leaves out a relationship the model does not have yet", () => {
    const unknown: ViewDetail = {
      ...detail,
      lines: [{ ...line, relationships: [s.r3.id, "relationship-new"] }],
    }
    const partial = render({ type: "line", id: line.id }, unknown)
    expect(partial).toContain("Checkout Controller → Orders DB")
    expect(partial).not.toContain("relationship-new")
  })
})

describe("a new relationship", () => {
  it("starts from the element, in Model's form", () => {
    const html = render({ type: "newRelationship", source: s.web.id })
    expect(html).toContain("New relationship")
    expect(html).toContain(">Cancel<")
  })
})

describe("something that is gone", () => {
  it("says so for an element", () => {
    expect(render({ type: "element", id: "gone" })).toContain(
      "This element is not in the workspace. It may have been deleted."
    )
  })

  it("says so for a relationship and for a line", () => {
    expect(render({ type: "relationship", id: "gone" })).toContain(
      "This relationship is not in the workspace. It may have been deleted."
    )
    expect(render({ type: "line", id: "gone" })).toContain(
      "This line is not on the view."
    )
  })
})
