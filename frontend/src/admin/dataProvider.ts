import { HttpError, type DataProvider, type Identifier } from "ra-core"

import { ApiError, api, type ListParams } from "@/api/client"
import type {
  Element,
  ElementCollection,
  Location,
  Workspace,
} from "@/api/types"

/** The admin's resource names. The two element resources are named like the API's paths. */
export const WORKSPACES = "workspaces"
export const ELEMENT_RESOURCES: ElementCollection[] = [
  "people",
  "software-systems",
]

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

/**
 * Translates react-admin's calls to ruedi's API.
 *
 * People and software systems live inside a workspace, which react-admin's calls do not
 * carry. `currentWorkspace` supplies the key of the one the admin is showing.
 */
export function ruediDataProvider(
  currentWorkspace: () => string | null
): DataProvider {
  const elementsOf = (resource: string) => {
    if (!ELEMENT_RESOURCES.includes(resource as ElementCollection)) {
      throw new HttpError(`Unknown resource '${resource}'`, 404)
    }
    const workspace = currentWorkspace()
    return workspace
      ? api.elements(workspace, resource as ElementCollection)
      : null
  }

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
    const elements = elementsOf(resource)
    if (!elements) return { data: [] as Element[], total: 0 }
    const page = await elements.list(params)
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
    const elements = elementsOf(resource)
    if (!elements) throw new HttpError(NO_WORKSPACE, 400)
    return elements.remove(String(id))
  }

  const provider = {
    getList: (resource, { pagination, sort, filter }) =>
      run(() =>
        list(resource, {
          page: pagination?.page,
          size: pagination?.perPage,
          sort: sort ? sortParam(resource, sort.field, sort.order) : undefined,
          q: filter?.q,
          location: filter?.location as Location | undefined,
        })
      ),

    getOne: (resource, { id }) =>
      run(async () => {
        if (resource === WORKSPACES) {
          return { data: toRecord(await api.workspaces.get(String(id))) }
        }
        const elements = elementsOf(resource)
        if (!elements) throw new HttpError(NO_WORKSPACE, 400)
        return { data: await elements.get(String(id)) }
      }),

    getMany: (resource, { ids }) =>
      run(async () => ({ data: await getMany(resource, ids) })),

    getManyReference: () =>
      Promise.reject(
        new HttpError("ruedi's admin has no referenced lists", 400)
      ),

    create: (resource, { data }) =>
      run(async () => {
        if (resource === WORKSPACES) {
          const created = await api.workspaces.create({
            name: data.name ?? "",
            // An empty key lets the server derive one from the name.
            key: data.key || null,
            description: data.description || null,
          })
          return { data: toRecord(created) }
        }
        const elements = elementsOf(resource)
        if (!elements) throw new HttpError(NO_WORKSPACE, 400)
        const created = await elements.create({
          name: data.name ?? "",
          description: data.description || null,
          location: data.location ?? "internal",
        })
        return { data: created }
      }),

    // Only the editable fields and the version go back: the API refuses fields it does not know.
    update: (resource, { id, data, previousData }) =>
      run(async () => {
        const version = data.version ?? previousData?.version
        if (resource === WORKSPACES) {
          const updated = await api.workspaces.update(String(id), {
            name: data.name ?? "",
            description: data.description || null,
            version,
          })
          return { data: toRecord(updated) }
        }
        const elements = elementsOf(resource)
        if (!elements) throw new HttpError(NO_WORKSPACE, 400)
        const updated = await elements.update(String(id), {
          name: data.name ?? "",
          description: data.description || null,
          location: data.location,
          version,
        })
        return { data: updated }
      }),

    updateMany: () =>
      Promise.reject(
        new HttpError(
          "ruedi's admin does not update several records at once",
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
  const mapped =
    field === "id" ? (resource === WORKSPACES ? "key" : "name") : field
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
