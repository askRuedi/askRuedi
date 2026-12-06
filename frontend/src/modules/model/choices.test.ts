import { describe, expect, it } from "vitest"

import type { Model } from "@/api/types"
import {
  chosenGroup,
  groupChoices,
  keptTarget,
  labelsOf,
  parentChoices,
  targetChoices,
} from "./choices"
import { kindInfo, labelOf } from "./kinds"
import { deployedBookshop, element, group } from "./testModel"

const d = deployedBookshop()
const ids = (list: { id: string }[]) => list.map((e) => e.id)

describe("labels for lists", () => {
  it("are computed once for the whole model, the same as one at a time", () => {
    const labels = labelsOf(d.model)
    for (const e of d.model.elements) {
      expect(labels.get(e.id)).toBe(labelOf(d.model, e.id))
    }
    expect(labels.get(d.webInstance.id)).toBe("Live / AWS / EKS / Web App")
  })

  it("take linear time: three thousand elements in well under a second", () => {
    const store = element("software_system", "Big")
    const many = Array.from({ length: 3000 }, (_, i) =>
      element("container", `C${i}`, { parent: store.id })
    )
    const big: Model = { ...d.model, elements: [store, ...many] }
    const started = performance.now()
    const labels = labelsOf(big)
    expect(performance.now() - started).toBeLessThan(250)
    expect(labels.get(many[2999].id)).toBe("Big / C2999")
  })

  it("stop at a cycle in the parent links instead of hanging", () => {
    const a = element("deployment_node", "A")
    const b = element("deployment_node", "B", { parent: a.id })
    a.parent = b.id
    const cyclic: Model = { ...d.model, elements: [a, b] }
    expect(labelsOf(cyclic).get(a.id)).toBe("B / A")
    expect(labelOf(cyclic, a.id)).toBe("B / A")
  })
})

describe("the parents an element can be given", () => {
  it("are the elements of the kinds it may sit inside", () => {
    expect(ids(parentChoices(d.model, kindInfo("container")!))).toEqual(
      ids(d.model.elements.filter((e) => e.kind === "software_system"))
    )
    expect(ids(parentChoices(d.model, kindInfo("component")!))).toEqual([
      d.web.id,
      d.database.id,
    ])
    expect(parentChoices(d.model, kindInfo("person")!)).toEqual([])
  })

  it("stay in the deployment environment, and leave out the element and what is inside it", () => {
    const node = kindInfo("deployment_node")!
    expect(ids(parentChoices(d.model, node, undefined, d.live.id))).toEqual([
      d.aws.id,
      d.eks.id,
    ])
    expect(ids(parentChoices(d.model, node, undefined, d.staging.id))).toEqual([
      d.laptop.id,
    ])
    // AWS cannot move into itself or into EKS, which sits inside it.
    expect(parentChoices(d.model, node, d.aws, d.live.id)).toEqual([])
    expect(ids(parentChoices(d.model, node, d.eks, d.live.id))).toEqual([
      d.aws.id,
    ])
  })
})

describe("the groups an element can be put into", () => {
  it("are the groups of its parent, or of the workspace for a top-level element", () => {
    const bank = group("Big Bank")
    const storefront = group("Storefront", d.store)
    const model = { ...d.model, groups: [bank, storefront] }
    expect(groupChoices(model, "")).toEqual([bank])
    expect(groupChoices(model, d.store.id)).toEqual([storefront])
    expect(groupChoices(model, d.web.id)).toEqual([])
  })

  it("forget a group that is gone, so that the form shows and saves None", () => {
    const storefront = group("Storefront", d.store)
    const model = { ...d.model, groups: [storefront] }
    expect(chosenGroup(model, d.store.id, storefront.id)).toBe(storefront.id)
    expect(chosenGroup(model, d.store.id, "group-deleted")).toBe("")
    // A group of another parent is gone from here too.
    expect(chosenGroup(model, "", storefront.id)).toBe("")
    expect(chosenGroup(model, d.store.id, "")).toBe("")
  })
})

describe("the targets a relationship can point at", () => {
  it("are the kinds the source may connect to, never the source itself", () => {
    const fromShopper = ids(targetChoices(d.model, d.shopper.id))
    expect(fromShopper).toContain(d.web.id)
    expect(fromShopper).not.toContain(d.shopper.id)
    expect(fromShopper).not.toContain(d.aws.id)
    expect(fromShopper).not.toContain(d.webInstance.id)
  })

  it("stay in the source's deployment environment", () => {
    expect(ids(targetChoices(d.model, d.balancer.id)).sort()).toEqual(
      [d.eks.id, d.webInstance.id].sort()
    )
    expect(ids(targetChoices(d.model, d.webInstance.id))).toEqual([
      d.balancer.id,
    ])
  })

  it("leave out what the source sits inside and what sits inside it", () => {
    const fromWeb = ids(targetChoices(d.model, d.web.id))
    expect(fromWeb).not.toContain(d.store.id)
    expect(fromWeb).not.toContain(d.basket.id)
    expect(fromWeb).toContain(d.database.id)
    const fromStore = ids(targetChoices(d.model, d.store.id))
    expect(fromStore).not.toContain(d.web.id)
    expect(fromStore).not.toContain(d.basket.id)
    expect(fromStore).toContain(d.payments.id)
    expect(ids(targetChoices(d.model, d.balancer.id))).not.toContain(d.aws.id)
  })

  it("drop a chosen target that the new source cannot point at", () => {
    expect(keptTarget(d.model, d.shopper.id, d.web.id)).toBe(d.web.id)
    expect(keptTarget(d.model, d.web.id, d.web.id)).toBe("")
    expect(keptTarget(d.model, d.web.id, d.store.id)).toBe("")
    expect(keptTarget(d.model, d.balancer.id, d.web.id)).toBe("")
    expect(keptTarget(d.model, d.shopper.id, "")).toBe("")
  })

  it("are everything when no source is chosen yet", () => {
    expect(targetChoices(d.model, "")).toHaveLength(d.model.elements.length)
  })
})
