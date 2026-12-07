import { describe, expect, it, vi } from "vitest"

import { ApiError } from "@/api/client"
import type { Relationship, ViewDetail } from "@/api/types"
import { deployedBookshop, relationship } from "../model/testModel"
import {
  connect,
  isReattach,
  mayDrop,
  sideOfHandle,
  waitingSource,
} from "./connect"
import { containerView } from "./testViews"

describe("where a line may be dropped", () => {
  it("allows a person onto a container", () => {
    const { model, shopper, ordersDb } = containerView()
    expect(mayDrop(model, shopper.id, ordersDb.id)).toBe(true)
  })

  it("refuses a card onto itself", () => {
    const { model, web } = containerView()
    expect(mayDrop(model, web.id, web.id)).toBe(false)
  })

  it("refuses an element onto what it sits inside, and the other way round", () => {
    const { model, web, store } = containerView()
    expect(mayDrop(model, web.id, store.id)).toBe(false)
    expect(mayDrop(model, store.id, web.id)).toBe(false)
  })

  it("refuses what Model does not allow between the two kinds", () => {
    const { model, aws, web } = deployedBookshop()
    expect(mayDrop(model, aws.id, web.id)).toBe(false)
  })

  it("refuses an end the model does not have", () => {
    const { model, web } = containerView()
    expect(mayDrop(model, web.id, "gone")).toBe(false)
  })
})

describe("the side a handle stands for", () => {
  it("reads each handle's side", () => {
    expect(sideOfHandle("t")).toBe("top")
    expect(sideOfHandle("r")).toBe("right")
    expect(sideOfHandle("b")).toBe("bottom")
    expect(sideOfHandle("l")).toBe("left")
  })

  it("has none without a handle", () => {
    expect(sideOfHandle(null)).toBeNull()
    expect(sideOfHandle(undefined)).toBeNull()
    expect(sideOfHandle("x")).toBeNull()
  })
})

describe("connecting two cards", () => {
  const answer = {} as ViewDetail

  it("creates the relationship and then stores the sides", async () => {
    const { ordersDb, provider } = containerView()
    const created = relationship(ordersDb, provider)
    const calls: string[] = []
    const createRelationship = vi.fn(async () => {
      calls.push("create")
      return created
    })
    const attach = vi.fn(async () => {
      calls.push("attach")
      return answer
    })

    const result = await connect(
      { createRelationship, attach },
      {
        source: ordersDb.id,
        target: provider.id,
        sourceHandle: "b",
        targetHandle: "l",
      }
    )

    expect(calls).toEqual(["create", "attach"])
    expect(createRelationship).toHaveBeenCalledWith({
      source: ordersDb.id,
      target: provider.id,
    })
    expect(attach).toHaveBeenCalledWith(created.id, {
      sourceSide: "bottom",
      targetSide: "left",
    })
    expect(result).toBe(created)
  })

  it("stops at Model's refusal: no sides are stored", async () => {
    const { web, orders } = containerView()
    const refusal = new ApiError({
      status: 409,
      code: "relationship_exists",
      detail: "Web App already has a relationship to Order Service.",
    })
    const createRelationship = vi.fn((): Promise<Relationship> =>
      Promise.reject(refusal)
    )
    const attach = vi.fn(async () => answer)

    await expect(
      connect(
        { createRelationship, attach },
        {
          source: web.id,
          target: orders.id,
          sourceHandle: "r",
          targetHandle: "l",
        }
      )
    ).rejects.toBe(refusal)
    expect(attach).not.toHaveBeenCalled()
  })

  it("stores no sides when connecting without handles", async () => {
    const { shopper, ordersDb } = containerView()
    const created = relationship(shopper, ordersDb)
    const createRelationship = vi.fn(async () => created)
    const attach = vi.fn(async () => answer)

    const result = await connect(
      { createRelationship, attach },
      { source: shopper.id, target: ordersDb.id }
    )

    expect(createRelationship).toHaveBeenCalledWith({
      source: shopper.id,
      target: ordersDb.id,
    })
    expect(attach).not.toHaveBeenCalled()
    expect(result).toBe(created)
  })
})

describe("moving an end of a line", () => {
  it("is a reattach between the same two cards", () => {
    const { detail, web, orders, r2 } = containerView()
    const line = detail.lines.find((l) => l.id === r2.id)!
    expect(isReattach(line, { source: web.id, target: orders.id })).toBe(true)
  })

  it("is not when either end is another card", () => {
    const { detail, web, orders, ordersDb, r2 } = containerView()
    const line = detail.lines.find((l) => l.id === r2.id)!
    expect(isReattach(line, { source: ordersDb.id, target: orders.id })).toBe(
      false
    )
    expect(isReattach(line, { source: web.id, target: ordersDb.id })).toBe(
      false
    )
  })
})

describe("the wait after Connect", () => {
  it("goes on while its source is a card on the view", () => {
    const { detail, web } = containerView()
    expect(waitingSource(web.id, detail)).toBe(web.id)
  })

  it("ends when its source is no longer a card on the view", () => {
    const { detail, web } = containerView()
    const without = {
      ...detail,
      elements: detail.elements.filter((e) => e.element !== web.id),
    }
    expect(waitingSource(web.id, without)).toBeNull()
  })

  it("is nothing when nothing waits", () => {
    const { detail } = containerView()
    expect(waitingSource(null, detail)).toBeNull()
  })
})
