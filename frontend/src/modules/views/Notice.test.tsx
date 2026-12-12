import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import type { Model, Pending, ViewDetail } from "@/api/types"
import { element } from "../model/testModel"
import { Notice, noticeActions, noticeSummary, noticeTexts } from "./Notice"
import { componentView, containerView } from "./testViews"

const nothing: Pending = { add: [], remove: [], conflicts: [] }

/** The container view of Online Store, with Audit Log and Search Index new in the model. */
function withNewContainers() {
  const s = containerView()
  const auditLog = element("container", "Audit Log", { parent: s.store.id })
  const search = element("container", "Search Index", { parent: s.store.id })
  const model: Model = {
    ...s.model,
    elements: [...s.model.elements, auditLog, search],
  }
  return { ...s, model, auditLog, search }
}

describe("the notice's texts", () => {
  it("names one addition by its kind", () => {
    const s = withNewContainers()
    const texts = noticeTexts(
      { ...nothing, add: [s.auditLog.id] },
      s.detail,
      s.model
    )
    expect(texts.add).toBe(
      "1 container fits this view and is not on it: Audit Log"
    )
  })

  it("names several additions of one kind by that kind", () => {
    const s = withNewContainers()
    const texts = noticeTexts(
      { ...nothing, add: [s.auditLog.id, s.search.id] },
      s.detail,
      s.model
    )
    expect(texts.add).toBe(
      "2 containers fit this view and are not on it: Audit Log, Search Index"
    )
  })

  it("calls additions of mixed kinds elements, in the order given", () => {
    const s = withNewContainers()
    const texts = noticeTexts(
      { ...nothing, add: [s.support.id, s.mail.id, s.auditLog.id] },
      s.detail,
      s.model
    )
    expect(texts.add).toBe(
      "3 elements fit this view and are not on it: Support Agent, Mail Service, Audit Log"
    )
  })

  it("names one removal", () => {
    const s = containerView()
    const texts = noticeTexts(
      { ...nothing, remove: [s.shopper.id] },
      s.detail,
      s.model
    )
    expect(texts.remove).toBe("Shopper no longer fits this view.")
  })

  it("counts several removals", () => {
    const s = containerView()
    const texts = noticeTexts(
      { ...nothing, remove: [s.shopper.id, s.provider.id] },
      s.detail,
      s.model
    )
    expect(texts.remove).toBe(
      "2 elements no longer fit this view: Shopper, Payment Provider."
    )
  })

  it("says a card is now part of another card", () => {
    const s = containerView()
    const model: Model = {
      ...s.model,
      elements: s.model.elements.map((e) =>
        e.id === s.ordersDb.id ? { ...e, parent: s.backOffice.id } : e
      ),
    }
    const texts = noticeTexts(
      { ...nothing, conflicts: [s.ordersDb.id] },
      s.detail,
      model
    )
    expect(texts.conflicts).toEqual([
      "Orders DB is now part of Back Office, which is on this view.",
    ])
  })

  it("says a card now contains what the view is about", () => {
    const s = componentView()
    const model: Model = {
      ...s.model,
      elements: s.model.elements.map((e) =>
        e.id === s.orders.id ? { ...e, parent: s.backOffice.id } : e
      ),
    }
    const detail: ViewDetail = {
      ...s.detail,
      elements: [
        ...s.detail.elements,
        { element: s.backOffice.id, x: 0, y: 600 },
      ],
    }
    const texts = noticeTexts(
      { ...nothing, conflicts: [s.backOffice.id] },
      detail,
      model
    )
    expect(texts.conflicts).toEqual([
      "Back Office now contains what this view is about.",
    ])
  })

  it("has nothing to say when nothing is pending", () => {
    const s = containerView()
    expect(noticeTexts(nothing, s.detail, s.model)).toEqual({
      add: null,
      remove: null,
      conflicts: [],
    })
    expect(noticeTexts({}, s.detail, s.model)).toEqual({
      add: null,
      remove: null,
      conflicts: [],
    })
  })
})

describe("the notice's buttons", () => {
  it("send what each decision means", () => {
    expect(noticeActions).toEqual({
      add: [
        { label: "Add", body: { add: "accept" } },
        { label: "Dismiss", body: { add: "dismiss" } },
      ],
      remove: [
        { label: "Remove", body: { remove: "accept" } },
        { label: "Keep", body: { remove: "dismiss" } },
      ],
      conflicts: [{ label: "Remove", body: { conflicts: "accept" } }],
    })
  })
})

describe("the notice", () => {
  const render = (detail: ViewDetail, model: Model) =>
    renderToString(<Notice view={detail} model={model} onCatchUp={() => {}} />)

  it("shows no bar when nothing is pending", () => {
    const s = containerView()
    expect(render(s.detail, s.model)).toBe("")
  })

  it("shows a bar for each list, with exactly its buttons", () => {
    const s = withNewContainers()
    const model: Model = {
      ...s.model,
      elements: s.model.elements.map((e) =>
        e.id === s.ordersDb.id ? { ...e, parent: s.backOffice.id } : e
      ),
    }
    const detail: ViewDetail = {
      ...s.detail,
      pending: {
        add: [s.auditLog.id],
        remove: [s.shopper.id],
        conflicts: [s.ordersDb.id],
      },
    }
    const html = render(detail, model)
    const buttons = [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(
      (m) => m[1]
    )

    expect(buttons).toEqual(["Add", "Dismiss", "Remove", "Keep", "Remove"])
    expect(html).toContain(
      "1 container fits this view and is not on it: Audit Log"
    )
    expect(html).toContain("Shopper no longer fits this view.")
    expect(html).toContain(
      "Orders DB is now part of Back Office, which is on this view."
    )
  })
})

describe("the notice said small", () => {
  it("counts what is missing and what no longer fits, each on its own", () => {
    expect(noticeSummary({ add: ["a"], remove: [], conflicts: [] })).toEqual({
      missing: "1 element not shown",
      misfit: null,
    })
    expect(
      noticeSummary({ add: ["a", "b"], remove: ["c"], conflicts: ["d", "e"] })
    ).toEqual({
      missing: "2 elements not shown",
      misfit: "3 elements no longer fit",
    })
  })

  it("says nothing when nothing is pending", () => {
    expect(noticeSummary({ add: [], remove: [], conflicts: [] })).toEqual({
      missing: null,
      misfit: null,
    })
  })
})
