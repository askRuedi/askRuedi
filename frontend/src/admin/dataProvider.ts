import { HttpError, type DataProvider, type Identifier } from "ra-core"

import { ApiError, api, type ListParams } from "@/api/client"
import type { Workspace } from "@/api/types"

/** The admin's resource names. Those of the model are named like the API's paths. */
export const WORKSPACES = "workspaces"

/** Elements of any kind, to read: what a relationship's ends refer to. */
export const ELEMENTS = "elements"

/**
 * The lists of the model the admin can write, each with the fields it sends back. Only
 * these and the version go to the API, which refuses fields it does not know.
 */
const MODEL_RESOURCES: Record<string, { fields: string[]; sort: string }> = {
  people: {
    fields: ["name", "description", "external", "group"],
    sort: "name",
  },
  "software-systems": {
    fields: ["name", "description", "external", "group"],
    sort: "name",
  },
  containers: {
    fields: ["name", "description", "technologies", "parent", "group"],
    sort: "name",
  },
  components: {
    fields: ["name", "description", "technologies", "parent", "group"],
    sort: "name",
  },
  groups: { fields: ["name", "parent", "colour"], sort: "name" },
  relationships: {
    fields: ["source", "target", "description", "technologies"],
    sort: "description",
  },
}

/**
 * Every resource that lives inside a workspace. The layout clears them when another
 * workspace is chosen. The name dates from when elements were the only ones.
 */
export const ELEMENT_RESOURCES: string[] = [
  ...Object.keys(MODEL_RESOURCES),
  ELEMENTS,
]

/** Fields the API wants as text even when empty, so that it can say what is missing. */
const NEVER_NULL = ["name", "source", "target"]

/** What a list can be narrowed by, beyond the search. */
const FILTERS = [
  "external",
  "kind",
  "parent",
  "group",
  "source",
  "target",
  "element",
] as const

/** A workspace as the admin sees it: `id` is the key, and the API's own id moves to `uuid`. */
export type WorkspaceRecord = Omit<Workspace, "id"> & {
  id: string
  uuid: string
}

const toRecord = (workspace: Workspace): WorkspaceRecord => ({
  ...workspace,
  id: workspace.key,
  uuid: workspace.id,
})

const NO_WORKSPACE = "Choose a workspace first. If there is none, create one."

// Keeps the request's address short and its answer within one page (the API's limit is 200).
const IDS_PER_REQUEST = 100

type ModelRecord = { id: string } & Record<string, unknown>

/**
 * Translates react-admin's calls to Ruedi's API.
 *
 * The model lives inside a workspace, which react-admin's calls do not carry.
 * `currentWorkspace` supplies the key of the one the admin is showing.
 */
export function ruediDataProvider(
  currentWorkspace: () => string | null
): DataProvider {
  /** The API's list for a resource of the model, or null when no workspace is selected. */
  const recordsOf = (resource: string, writing = false) => {
    if (resource === ELEMENTS) {
      if (writing) {
        throw new HttpError("Elements are written through their own kind", 400)
      }
    } else if (!(resource in MODEL_RESOURCES)) {
      throw new HttpError(`Unknown resource '${resource}'`, 404)
    }
    const workspace = currentWorkspace()
    return workspace ? api.records<ModelRecord>(workspace, resource) : null
  }

  /** The fields of a form that the API accepts for this resource; empty text means none. */
  const bodyOf = (resource: string, data: Record<string, unknown>) =>
    Object.fromEntries(
      MODEL_RESOURCES[resource].fields.map((field) => {
        const value = data[field]
        const empty = value === undefined || value === null || value === ""
        return [field, empty ? (NEVER_NULL.includes(field) ? "" : null) : value]
      })
    )

  const run = async <T>(call: () => Promise<T>): Promise<T> => {
    try {
      return await call()
    } catch (error) {
      throw toHttpError(error)
    }
  }

  const list = async (resource: string, params: ListParams) => {
    if (resource === WORKSPACES) {
      const page = await api.workspaces.list(params)
      return { data: page.items.map(toRecord), total: page.total }
    }
    const records = recordsOf(resource)
    if (!records) return { data: [] as ModelRecord[], total: 0 }
    const page = await records.list(params)
    return { data: page.items, total: page.total }
  }

  const getMany = async (resource: string, ids: Identifier[]) => {
    const data: unknown[] = []
    for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
      const chunk = ids.slice(i, i + IDS_PER_REQUEST).map(String)
      data.push(
        ...(await list(resource, { ids: chunk, size: IDS_PER_REQUEST })).data
      )
    }
    return data
  }

  const remove = async (resource: string, id: Identifier) => {
    if (resource === WORKSPACES) return api.workspaces.remove(String(id))
    const records = recordsOf(resource, true)
    if (!records) throw new HttpError(NO_WORKSPACE, 400)
    return records.remove(String(id))
  }

  const provider = {
    getList: (resource, { pagination, sort, filter }) =>
      run(() =>
        list(resource, {
          page: pagination?.page,
          size: pagination?.perPage,
          sort: sort ? sortParam(resource, sort.field, sort.order) : undefined,
          q: filter?.q,
          ...Object.fromEntries(
            FILTERS.map((name) => [name, filter?.[name] as string | undefined])
          ),
        })
      ),

    getOne: (resource, { id }) =>
      run(async () => {
        if (resource === WORKSPACES) {
          return { data: toRecord(await api.workspaces.get(String(id))) }
        }
        const records = recordsOf(resource)
        if (!records) throw new HttpError(NO_WORKSPACE, 400)
        return { data: await records.get(String(id)) }
      }),

    getMany: (resource, { ids }) =>
      run(async () => ({ data: await getMany(resource, ids) })),

    getManyReference: () =>
      Promise.reject(
        new HttpError("Ruedi's admin has no referenced lists", 400)
      ),

    create: (resource, { data }) =>
      run(async () => {
        if (resource === WORKSPACES) {
          const created = await api.workspaces.create({
            name: data.name ?? "",
            // An empty key lets the server derive one from the name.
            key: data.key || null,
            description: data.description || null,
            // Without a colour the server makes the workspace blue.
            colour: data.colour || null,
          })
          return { data: toRecord(created) }
        }
        const records = recordsOf(resource, true)
        if (!records) throw new HttpError(NO_WORKSPACE, 400)
        return { data: await records.create(bodyOf(resource, data)) }
      }),

    // Only the editable fields and the version go back: the API refuses fields it does not know.
    update: (resource, { id, data, previousData }) =>
      run(async () => {
        const version = data.version ?? previousData?.version
        if (resource === WORKSPACES) {
          const updated = await api.workspaces.update(String(id), {
            name: data.name ?? "",
            description: data.description || null,
            // Without a colour the workspace keeps the one it has.
            colour: data.colour || null,
            version,
          })
          return { data: toRecord(updated) }
        }
        const records = recordsOf(resource, true)
        if (!records) throw new HttpError(NO_WORKSPACE, 400)
        const updated = await records.update(String(id), {
          ...bodyOf(resource, data),
          version,
        })
        return { data: updated }
      }),

    updateMany: () =>
      Promise.reject(
        new HttpError(
          "Ruedi's admin does not update several records at once",
          400
        )
      ),

    delete: (resource, { id, previousData }) =>
      run(async () => {
        await remove(resource, id)
        return { data: previousData ?? { id } }
      }),

    deleteMany: (resource, { ids }) =>
      run(async () => {
        for (const id of ids) await remove(resource, id)
        return { data: ids }
      }),
  } as DataProvider

  return provider
}

/** react-admin sorts by `id` unless told otherwise; the API has no such sort field. */
function sortParam(resource: string, field: string, order: string): string {
  const byDefault =
    resource === WORKSPACES
      ? "key"
      : (MODEL_RESOURCES[resource]?.sort ?? "name")
  const mapped = field === "id" ? byDefault : field
  return `${mapped},${order.toLowerCase()}`
}

/**
 * react-admin shows `body.errors` at the fields of the form that was saved. `body` also
 * keeps the API's `code`, `current` and `suggestion` for the screens that need them.
 */
function toHttpError(error: unknown): unknown {
  if (!(error instanceof ApiError)) return error
  const fields = error.fieldErrors
  let message = error.message
  if (error.code === "key_taken" && error.problem.suggestion) {
    fields.key = `${fields.key} '${error.problem.suggestion}' is free.`
  }
  if (error.code === "stale_version") {
    message = "This record was changed elsewhere after you opened it."
  }
  return new HttpError(message, error.status, {
    code: error.code,
    current: error.problem.current,
    suggestion: error.problem.suggestion,
    ...(Object.keys(fields).length ? { errors: fields } : {}),
  })
}
