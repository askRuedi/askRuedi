import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { viewReloaded, viewsKey } from "./queries"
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
