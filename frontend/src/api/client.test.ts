import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ApiError, api, listAll } from "./client"

const fetchMock = vi.fn()

function respond(
  status: number,
  body?: unknown,
  contentType = "application/json"
) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { "Content-Type": contentType },
  })
}

function problem(status: number, code: string, extra: object = {}) {
  return respond(
    status,
    {
      type: `https://askruedi.com/problems/${code}`,
      title: code,
      status,
      detail: `${code} detail`,
      code,
      errors: [],
      current: null,
      suggestion: null,
      ...extra,
    },
    "application/problem+json"
  )
}

async function failure(call: Promise<unknown>): Promise<ApiError> {
  const error = await call.then(
    () => undefined,
    (e: unknown) => e
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe("requests", () => {
  it("sends list parameters and leaves out the empty ones", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { items: [], total: 0, page: 2, size: 10 })
    )

    await api
      .elements("acme", "people")
      .list({
        page: 2,
        size: 10,
        sort: "name,desc",
        q: "",
        ids: ["a", "b"],
        location: "external",
      })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(
      "/api/workspaces/acme/model/people?page=2&size=10&sort=name%2Cdesc&ids=a%2Cb&location=external"
    )
    expect(init.method).toBe("GET")
  })

  it("sends a JSON body and returns the record", async () => {
    fetchMock.mockResolvedValue(respond(201, { key: "acme", name: "Acme" }))

    const created = await api.workspaces.create({ name: "Acme" })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/workspaces")
    expect(init.method).toBe("POST")
    expect(init.headers["Content-Type"]).toBe("application/json")
    expect(JSON.parse(init.body)).toEqual({ name: "Acme" })
    expect(created).toEqual({ key: "acme", name: "Acme" })
  })

  it("returns nothing for 204", async () => {
    fetchMock.mockResolvedValue(respond(204))
    await expect(api.workspaces.remove("acme")).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0][0]).toBe("/api/workspaces/acme")
  })

  it("reads every page of a list", async () => {
    fetchMock
      .mockResolvedValueOnce(
        respond(200, { items: [1, 2], total: 3, page: 1, size: 200 })
      )
      .mockResolvedValueOnce(
        respond(200, { items: [3], total: 3, page: 2, size: 200 })
      )

    const all = await listAll(api.workspaces.list as never)

    expect(all).toEqual([1, 2, 3])
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/workspaces?page=1&size=200",
      "/api/workspaces?page=2&size=200",
    ])
  })
})

describe("errors", () => {
  it("turns a validation problem into one sentence per field", async () => {
    fetchMock.mockResolvedValue(
      problem(400, "validation_failed", {
        errors: [
          { field: "name", message: "is required" },
          { field: "description", message: "must be at most 2000 characters" },
        ],
      })
    )

    const error = await failure(api.workspaces.create({ name: "" }))

    expect(error.status).toBe(400)
    expect(error.code).toBe("validation_failed")
    expect(error.message).toBe("validation_failed detail")
    expect(error.fieldErrors).toEqual({
      name: "Name is required.",
      description: "Description must be at most 2000 characters.",
    })
  })

  it("joins several messages about the same field", async () => {
    fetchMock.mockResolvedValue(
      problem(400, "validation_failed", {
        errors: [
          { field: "sort", message: "must be one of key, name" },
          { field: "sort", message: "direction must be asc or desc" },
        ],
      })
    )
    const error = await failure(api.workspaces.list({ sort: "x,y" }))
    expect(error.fieldErrors.sort).toBe(
      "Sort must be one of key, name. Sort direction must be asc or desc."
    )
  })

  it("reports a taken name at the name field", async () => {
    fetchMock.mockResolvedValue(
      problem(409, "name_taken", {
        errors: [{ field: "name", message: "is already in use" }],
      })
    )
    const error = await failure(
      api.elements("acme", "people").create({ name: "Customer" })
    )
    expect(error.code).toBe("name_taken")
    expect(error.fieldErrors).toEqual({ name: "Name is already in use." })
  })

  it("reports a taken key at the key field and keeps the suggestion", async () => {
    fetchMock.mockResolvedValue(
      problem(409, "key_taken", { suggestion: "acme-2" })
    )
    const error = await failure(
      api.workspaces.create({ name: "Acme", key: "acme" })
    )
    expect(error.fieldErrors).toEqual({ key: "Key is already in use." })
    expect(error.problem.suggestion).toBe("acme-2")
  })

  it("hands over the current record with a stale version, and only then", async () => {
    const current = { id: "p1", name: "Changed elsewhere", version: 3 }
    fetchMock.mockResolvedValueOnce(problem(409, "stale_version", { current }))
    const stale = await failure(
      api
        .elements("acme", "people")
        .update("p1", { name: "Mine", location: "internal", version: 2 })
    )
    expect(stale.code).toBe("stale_version")
    expect(stale.current()).toEqual(current)
    expect(stale.fieldErrors).toEqual({})

    fetchMock.mockResolvedValueOnce(problem(404, "not_found"))
    const missing = await failure(api.workspaces.get("nope"))
    expect(missing.code).toBe("not_found")
    expect(missing.current()).toBeUndefined()
  })

  it("copes with an error that is not a problem document", async () => {
    fetchMock.mockResolvedValue(
      new Response("<html>Bad gateway</html>", {
        status: 502,
        statusText: "Bad Gateway",
        headers: { "Content-Type": "text/html" },
      })
    )
    const error = await failure(api.info())
    expect(error.status).toBe(502)
    expect(error.code).toBe("http_error")
    expect(error.message).toBe("The server answered 502 Bad Gateway.")
    expect(error.fieldErrors).toEqual({})
  })

  it("reports a server that cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"))
    const error = await failure(api.info())
    expect(error.code).toBe("network")
    expect(error.status).toBe(0)
    expect(error.message).toBe("The server could not be reached.")
  })
})
