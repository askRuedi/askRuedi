import { HttpError } from "ra-core"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ruediDataProvider } from "./dataProvider"

const fetchMock = vi.fn()

function respond(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type":
        status >= 400 ? "application/problem+json" : "application/json",
    },
  })
}

function problem(status: number, code: string, extra: object = {}) {
  return respond(status, {
    status,
    code,
    detail: `${code} detail`,
    errors: [],
    current: null,
    suggestion: null,
    ...extra,
  })
}

/** The calls made so far, as "METHOD url" plus the parsed body. */
function calls() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    request: `${init.method} ${url}`,
    body: init.body ? JSON.parse(init.body) : undefined,
  }))
}

async function failure(call: Promise<unknown>): Promise<HttpError> {
  const error = await call.then(
    () => undefined,
    (e: unknown) => e
  )
  expect(error).toBeInstanceOf(HttpError)
  return error as HttpError
}

const acme = {
  id: "11111111-aaaa",
  key: "acme",
  name: "Acme",
  description: null,
  createdAt: "2026-12-05T10:00:00Z",
  updatedAt: "2026-12-05T10:00:00Z",
  version: 1,
}
const customer = {
  id: "p1",
  workspace: "acme",
  kind: "person",
  name: "Customer",
  description: "Buys things",
  external: true,
  createdAt: "2026-12-05T10:00:00Z",
  updatedAt: "2026-12-05T10:00:00Z",
  version: 4,
}

let workspace: string | null
const provider = ruediDataProvider(() => workspace)

beforeEach(() => {
  workspace = "acme"
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe("lists", () => {
  it("translates paging, sorting, search and the external filter", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { items: [customer], total: 41, page: 3, size: 10 })
    )

    const result = await provider.getList("people", {
      pagination: { page: 3, perPage: 10 },
      sort: { field: "updatedAt", order: "DESC" },
      filter: { q: "cust", external: "true" },
    })

    expect(calls()[0].request).toBe(
      "GET /api/workspaces/acme/model/people?page=3&size=10&sort=updatedAt%2Cdesc&q=cust&external=true"
    )
    expect(result).toEqual({ data: [customer], total: 41 })
  })

  it("reads software systems from their own path, in the selected workspace", async () => {
    workspace = "other"
    fetchMock.mockResolvedValue(
      respond(200, { items: [], total: 0, page: 1, size: 25 })
    )
    await provider.getList("software-systems", {
      pagination: { page: 1, perPage: 25 },
      sort: { field: "name", order: "ASC" },
      filter: {},
    })
    expect(calls()[0].request).toBe(
      "GET /api/workspaces/other/model/software-systems?page=1&size=25&sort=name%2Casc"
    )
  })

  it("uses the key as the id of a workspace and keeps the API's id as uuid", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { items: [acme], total: 1, page: 1, size: 25 })
    )

    const result = await provider.getList("workspaces", {
      pagination: { page: 1, perPage: 25 },
      sort: { field: "name", order: "ASC" },
      filter: {},
    })

    expect(calls()[0].request).toBe(
      "GET /api/workspaces?page=1&size=25&sort=name%2Casc"
    )
    expect(result.data[0]).toMatchObject({
      id: "acme",
      uuid: "11111111-aaaa",
      key: "acme",
      name: "Acme",
    })
  })

  it("replaces react-admin's default sort by id with a field the API can sort by", async () => {
    fetchMock.mockImplementation(async () =>
      respond(200, { items: [], total: 0, page: 1, size: 25 })
    )
    const params = {
      pagination: { page: 1, perPage: 25 },
      sort: { field: "id", order: "ASC" as const },
      filter: {},
    }
    await provider.getList("workspaces", params)
    await provider.getList("people", params)
    expect(calls().map((c) => c.request)).toEqual([
      "GET /api/workspaces?page=1&size=25&sort=key%2Casc",
      "GET /api/workspaces/acme/model/people?page=1&size=25&sort=name%2Casc",
    ])
  })

  it("shows an empty element list, without asking the API, when no workspace is selected", async () => {
    workspace = null
    const result = await provider.getList("people", {
      pagination: { page: 1, perPage: 25 },
      sort: { field: "name", order: "ASC" },
      filter: {},
    })
    expect(result).toEqual({ data: [], total: 0 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("fetches several records by id, a hundred per request", async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `id${i}`)
    fetchMock
      .mockResolvedValueOnce(
        respond(200, { items: [{ id: "id0" }], total: 1, page: 1, size: 100 })
      )
      .mockResolvedValueOnce(
        respond(200, { items: [{ id: "id100" }], total: 1, page: 1, size: 100 })
      )

    const result = await provider.getMany("people", { ids })

    expect(result.data).toEqual([{ id: "id0" }, { id: "id100" }])
    const urls = calls().map((c) => decodeURIComponent(c.request))
    expect(urls[0]).toBe(
      `GET /api/workspaces/acme/model/people?size=100&ids=${ids.slice(0, 100).join(",")}`
    )
    expect(urls[1]).toBe(
      `GET /api/workspaces/acme/model/people?size=100&ids=${ids.slice(100).join(",")}`
    )
  })

  it("fetches workspaces by key", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { items: [acme], total: 1, page: 1, size: 100 })
    )
    const result = await provider.getMany("workspaces", { ids: ["acme"] })
    expect(calls()[0].request).toBe("GET /api/workspaces?size=100&ids=acme")
    expect(result.data[0].id).toBe("acme")
  })
})

describe("single records", () => {
  it("reads a workspace by its key", async () => {
    fetchMock.mockResolvedValue(respond(200, acme))
    const result = await provider.getOne("workspaces", { id: "acme" })
    expect(calls()[0].request).toBe("GET /api/workspaces/acme")
    expect(result.data).toMatchObject({ id: "acme", uuid: "11111111-aaaa" })
  })

  it("creates a workspace, leaving the key to the server when it is empty", async () => {
    fetchMock.mockResolvedValue(respond(201, acme))

    const result = await provider.create("workspaces", {
      data: { name: "Acme", key: "", description: "" },
    })

    expect(calls()[0]).toEqual({
      request: "POST /api/workspaces",
      body: { name: "Acme", key: null, description: null, colour: null },
    })
    expect(result.data.id).toBe("acme")
  })

  it("creates an element in the selected workspace", async () => {
    fetchMock.mockResolvedValue(respond(201, customer))

    const result = await provider.create("people", {
      data: {
        name: "Customer",
        description: "Buys things",
        external: true,
      },
    })

    expect(calls()[0]).toEqual({
      request: "POST /api/workspaces/acme/model/people",
      body: {
        name: "Customer",
        description: "Buys things",
        external: true,
        group: null,
      },
    })
    expect(result.data).toEqual(customer)
  })

  it("updates a workspace with its editable fields and version only", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { ...acme, name: "Acme Corp", version: 2 })
    )
    const record = { ...acme, id: "acme", uuid: acme.id }

    const result = await provider.update("workspaces", {
      id: "acme",
      data: { ...record, name: "Acme Corp" },
      previousData: record,
    })

    // Neither `uuid` (unknown to the API) nor `id` (which now holds the key) may go back.
    expect(calls()[0]).toEqual({
      request: "PUT /api/workspaces/acme",
      body: { name: "Acme Corp", description: null, colour: null, version: 1 },
    })
    expect(result.data).toMatchObject({
      id: "acme",
      name: "Acme Corp",
      version: 2,
    })
  })

  it("updates an element, taking the version from the previous record if the form dropped it", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { ...customer, name: "Shopper", version: 5 })
    )

    await provider.update("people", {
      id: "p1",
      data: { name: "Shopper", description: "", external: false },
      previousData: customer,
    })

    expect(calls()[0]).toEqual({
      request: "PUT /api/workspaces/acme/model/people/p1",
      body: {
        name: "Shopper",
        description: null,
        external: false,
        group: null,
        version: 4,
      },
    })
  })

  it("deletes one record, and several one after the other", async () => {
    fetchMock.mockImplementation(async () => respond(204))

    const one = await provider.delete("people", {
      id: "p1",
      previousData: customer,
    })
    const many = await provider.deleteMany("workspaces", { ids: ["a", "b"] })

    expect(one.data).toEqual(customer)
    expect(many.data).toEqual(["a", "b"])
    expect(calls().map((c) => c.request)).toEqual([
      "DELETE /api/workspaces/acme/model/people/p1",
      "DELETE /api/workspaces/a",
      "DELETE /api/workspaces/b",
    ])
  })

  it("refuses to write an element when no workspace is selected", async () => {
    workspace = null
    const error = await failure(
      provider.create("people", { data: { name: "Nobody" } })
    )
    expect(error.message).toBe(
      "Choose a workspace first. If there is none, create one."
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("the model beyond people and software systems", () => {
  const page = { items: [], total: 0, page: 1, size: 25 }
  const first = {
    pagination: { page: 1, perPage: 25 },
    sort: { field: "id", order: "ASC" as const },
  }

  it("creates a container with its parent and technologies", async () => {
    fetchMock.mockResolvedValue(respond(201, { id: "c1" }))
    await provider.create("containers", {
      data: {
        name: "Web App",
        description: "",
        technologies: ["t1"],
        parent: "s1",
      },
    })
    expect(calls()[0]).toEqual({
      request: "POST /api/workspaces/acme/model/containers",
      body: {
        name: "Web App",
        description: null,
        technologies: ["t1"],
        parent: "s1",
        group: null,
      },
    })
  })

  it("updates a component with its editable fields and version only", async () => {
    fetchMock.mockResolvedValue(respond(200, { id: "k1" }))
    await provider.update("components", {
      id: "k1",
      data: {
        id: "k1",
        workspace: "acme",
        kind: "component",
        name: "Basket",
        description: "Holds the order",
        technologies: [],
        external: null,
        parent: "c1",
        group: "g1",
        version: 3,
      },
      previousData: { id: "k1", version: 3 },
    })
    expect(calls()[0]).toEqual({
      request: "PUT /api/workspaces/acme/model/components/k1",
      body: {
        name: "Basket",
        description: "Holds the order",
        technologies: [],
        parent: "c1",
        group: "g1",
        version: 3,
      },
    })
  })

  it("passes the parent filter", async () => {
    fetchMock.mockResolvedValue(respond(200, page))
    await provider.getList("components", { ...first, filter: { parent: "c1" } })
    expect(calls()[0].request).toBe(
      "GET /api/workspaces/acme/model/components?page=1&size=25&sort=name%2Casc&parent=c1"
    )
  })

  it("lists relationships of the selected workspace, by description unless told otherwise", async () => {
    fetchMock.mockResolvedValue(respond(200, page))
    await provider.getList("relationships", {
      ...first,
      filter: { q: "buys", element: "p1" },
    })
    expect(calls()[0].request).toBe(
      "GET /api/workspaces/acme/model/relationships?page=1&size=25&sort=description%2Casc&q=buys&element=p1"
    )
  })

  it("writes a relationship with both ends, its label and its version", async () => {
    fetchMock.mockResolvedValue(respond(201, { id: "r1" }))
    await provider.create("relationships", {
      data: { source: "p1", target: "c1", description: "Buys books" },
    })
    fetchMock.mockResolvedValue(respond(200, { id: "r1" }))
    await provider.update("relationships", {
      id: "r1",
      data: {
        source: "p1",
        target: "k1",
        description: "",
        technologies: ["t2"],
      },
      previousData: { id: "r1", version: 2 },
    })
    expect(calls()).toEqual([
      {
        request: "POST /api/workspaces/acme/model/relationships",
        body: {
          source: "p1",
          target: "c1",
          description: "Buys books",
          technologies: null,
        },
      },
      {
        request: "PUT /api/workspaces/acme/model/relationships/r1",
        body: {
          source: "p1",
          target: "k1",
          description: null,
          technologies: ["t2"],
          version: 2,
        },
      },
    ])
  })

  it("lists, creates and renames groups", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(respond(200, page)))
    await provider.getList("groups", { ...first, filter: { parent: "none" } })
    await provider.getList("people", { ...first, filter: { group: "g1" } })
    fetchMock.mockImplementation(() =>
      Promise.resolve(respond(201, { id: "g1" }))
    )
    await provider.create("groups", { data: { name: "Big Bank" } })
    await provider.update("groups", {
      id: "g2",
      data: { name: "Shop front", parent: "s1", colour: "teal" },
      previousData: { id: "g2", version: 1 },
    })
    expect(calls()).toEqual([
      {
        request:
          "GET /api/workspaces/acme/model/groups?page=1&size=25&sort=name%2Casc&parent=none",
        body: undefined,
      },
      {
        request:
          "GET /api/workspaces/acme/model/people?page=1&size=25&sort=name%2Casc&group=g1",
        body: undefined,
      },
      {
        request: "POST /api/workspaces/acme/model/groups",
        body: { name: "Big Bank", parent: null, colour: null },
      },
      {
        request: "PUT /api/workspaces/acme/model/groups/g2",
        body: { name: "Shop front", parent: "s1", colour: "teal", version: 1 },
      },
    ])
  })

  it("reads elements of any kind, for the ends of a relationship, and never writes them", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(respond(200, page)))
    await provider.getMany("elements", { ids: ["p1", "c1"] })
    await provider.getList("elements", { ...first, filter: { q: "web" } })
    expect(calls().map((c) => c.request)).toEqual([
      "GET /api/workspaces/acme/model/elements?size=100&ids=p1%2Cc1",
      "GET /api/workspaces/acme/model/elements?page=1&size=25&sort=name%2Casc&q=web",
    ])
    const error = await failure(
      provider.create("elements", { data: { name: "X" } })
    )
    expect(error.status).toBe(400)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("does not know resources Ruedi does not have", async () => {
    const error = await failure(
      provider.getList("gadgets", { ...first, filter: {} })
    )
    expect(error.status).toBe(404)
  })
})

describe("errors", () => {
  it("puts validation messages where react-admin shows them at the fields", async () => {
    fetchMock.mockResolvedValue(
      problem(400, "validation_failed", {
        errors: [{ field: "name", message: "is required" }],
      })
    )

    const error = await failure(
      provider.create("people", { data: { name: "" } })
    )

    expect(error.status).toBe(400)
    expect(error.body).toMatchObject({
      code: "validation_failed",
      errors: { name: "Name is required." },
    })
  })

  it("reports a taken name at the name field", async () => {
    fetchMock.mockResolvedValue(
      problem(409, "name_taken", {
        errors: [
          { field: "name", message: "is already used by another person" },
        ],
      })
    )
    const error = await failure(
      provider.update("people", {
        id: "p1",
        data: customer,
        previousData: customer,
      })
    )
    expect(error.body.errors).toEqual({
      name: "Name is already used by another person.",
    })
  })

  it("reports a taken key at the key field, with the free key the API suggests", async () => {
    fetchMock.mockResolvedValue(
      problem(409, "key_taken", { suggestion: "acme-2" })
    )
    const error = await failure(
      provider.create("workspaces", { data: { name: "Acme", key: "acme" } })
    )
    expect(error.body.errors).toEqual({
      key: "Key is already in use. 'acme-2' is free.",
    })
    expect(error.body.suggestion).toBe("acme-2")
  })

  it("passes on a stale version with the current record and no field messages", async () => {
    const current = { ...customer, name: "Changed elsewhere", version: 5 }
    fetchMock.mockResolvedValue(problem(409, "stale_version", { current }))

    const error = await failure(
      provider.update("people", {
        id: "p1",
        data: customer,
        previousData: customer,
      })
    )

    expect(error.status).toBe(409)
    expect(error.message).toBe(
      "This record was changed elsewhere after you opened it."
    )
    expect(error.body.code).toBe("stale_version")
    expect(error.body.current).toEqual(current)
    expect(error.body.errors).toBeUndefined()
  })

  it("passes on not found with the API's message", async () => {
    fetchMock.mockResolvedValue(
      problem(404, "not_found", { detail: "No person 'p9'" })
    )
    const error = await failure(provider.getOne("people", { id: "p9" }))
    expect(error.status).toBe(404)
    expect(error.message).toBe("No person 'p9'")
    expect(error.body.errors).toBeUndefined()
  })
})
