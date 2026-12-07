import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"

import {
  answered,
  keep,
  modelChanged,
  moveQueue,
  viewQuery,
  viewReloaded,
  viewsKey,
} from "./queries"
import { containerView } from "./testViews"

describe("reloading a view that was changed elsewhere", () => {
  it("makes the cached detail the newer record, and the list stale", async () => {
    const { detail } = containerView()
    const client = new QueryClient()
    const detailKey = [...viewsKey("acme"), "view", detail.id]
    const listKey = [...viewsKey("acme"), "list"]
    client.setQueryData(detailKey, detail)
    client.setQueryData(listKey, [detail])

    const newer = { ...detail, name: "Renamed elsewhere", version: 2 }
    await viewReloaded(client, "acme", newer)

    expect(client.getQueryData(detailKey)).toEqual(newer)
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true)
  })
})

describe("the queue of moves", () => {
  it("sends a second drag only after the first is answered, each as a move", async () => {
    const { detail, web, orders } = containerView()
    let answerFirst: () => void = () => {}
    type Body = { elements: { element: string; x: number; y: number }[] }
    const place = vi.fn<(id: string, body: Body) => Promise<typeof detail>>()
    place
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerFirst = () => resolve(detail)
          })
      )
      .mockImplementation(() => Promise.resolve(detail))
    const client = { place }
    const queue = moveQueue((body) => client.place(detail.id, body))

    const first = queue([{ element: web.id, x: 10, y: 20 }])
    const second = queue([{ element: orders.id, x: 30, y: 40 }])
    await Promise.resolve()
    expect(place).toHaveBeenCalledTimes(1)

    answerFirst()
    await first
    await second
    expect(place.mock.calls).toEqual([
      [
        detail.id,
        { elements: [{ element: web.id, x: 10, y: 20 }], move: true },
      ],
      [
        detail.id,
        { elements: [{ element: orders.id, x: 30, y: 40 }], move: true },
      ],
    ])
  })

  it("goes on with the next move when one fails", async () => {
    const sent: string[] = []
    const queue = moveQueue(async (body) => {
      sent.push(body.elements[0].element)
      if (sent.length === 1) throw new Error("offline")
    })

    await expect(queue([{ element: "a", x: 0, y: 0 }])).rejects.toThrow(
      "offline"
    )
    await queue([{ element: "b", x: 0, y: 0 }])
    expect(sent).toEqual(["a", "b"])
  })
})

describe("when the model has news for the views", () => {
  it("is when its data was updated after it was first seen", () => {
    expect(modelChanged(1000, 2000)).toBe(true)
  })

  it("is not the first load, nor an answer that is not newer, nor no data at all", () => {
    expect(modelChanged(0, 1000)).toBe(false)
    expect(modelChanged(1000, 1000)).toBe(false)
    expect(modelChanged(1000, 0)).toBe(false)
  })
})

describe("an answer written into the cache", () => {
  it("wins over a read of the view that was under way", async () => {
    const { detail } = containerView()
    const client = new QueryClient()
    const key = [...viewsKey("acme"), "view", detail.id]
    client.setQueryData(key, detail)
    let answerRead: (view: typeof detail) => void = () => {}
    const reading = client.fetchQuery({
      queryKey: key,
      queryFn: () =>
        new Promise<typeof detail>((resolve) => {
          answerRead = resolve
        }),
    })

    const newer = { ...detail, name: "Moved" }
    keep(client, "acme", newer)
    answerRead(detail)
    await reading.catch(() => undefined)

    expect(client.getQueryData(key)).toEqual(newer)
  })

  it("reads the list again when the call changed which elements are on the view", async () => {
    const { detail, web } = containerView()
    const client = new QueryClient()
    const listKey = [...viewsKey("acme"), "list"]
    const ofKey = [...listKey, { element: web.id }]
    client.setQueryData(listKey, [detail])
    client.setQueryData(ofKey, [detail])

    await answered(client, "acme", detail, false)
    expect(client.getQueryState(ofKey)?.isInvalidated).toBe(false)

    await answered(client, "acme", detail, true)
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true)
    expect(client.getQueryState(ofKey)?.isInvalidated).toBe(true)
  })
})

describe("the views as the panes read them", () => {
  it("are read again when shown again, whatever the app's default", async () => {
    const { detail } = containerView()
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 5_000 } },
    })
    const read = vi.fn(async () => detail)

    await client.fetchQuery({ ...viewQuery("acme", detail.id), queryFn: read })
    await client.fetchQuery({ ...viewQuery("acme", detail.id), queryFn: read })

    expect(read).toHaveBeenCalledTimes(2)
  })
})
