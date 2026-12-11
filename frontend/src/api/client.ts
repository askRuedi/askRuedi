import type {
  DeploymentEnvironment,
  Element,
  ElementCollection,
  ElementCreate,
  ElementUpdate,
  EnvironmentCreate,
  EnvironmentUpdate,
  Group,
  GroupCreate,
  GroupUpdate,
  Info,
  HealthReport,
  Model,
  Page,
  Problem,
  Relationship,
  RelationshipCreate,
  RelationshipUpdate,
  CatchUp,
  LibraryIcon,
  Starter,
  StorageInfo,
  Technology,
  TechnologyCreate,
  TechnologyMerge,
  TechnologyMergeRequest,
  TechnologyOwner,
  TechnologyUpdate,
  UploadedIcon,
  Side,
  View,
  ViewCreate,
  ViewDetail,
  ViewUpdate,
  Workspace,
  WorkspaceCreate,
  WorkspaceUpdate,
} from "./types"

/** Any failed call. `code` is the API's stable code, or `network` / `http_error` when there is none. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly problem: Problem

  constructor(problem: Problem) {
    super(problem.detail)
    this.name = "ApiError"
    this.status = problem.status
    this.code = problem.code
    this.problem = problem
  }

  /** The record as it is now, when the error is `stale_version`. */
  current<T>(): T | undefined {
    return this.code === "stale_version" && this.problem.current
      ? (this.problem.current as T)
      : undefined
  }

  /** One sentence per field the error concerns, ready to show beside that field. */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const { field, message } of this.problem.errors ?? []) {
      const sentence = sentenceFor(field, message)
      out[field] = out[field] ? `${out[field]} ${sentence}` : sentence
    }
    // A taken key is reported without a field entry.
    if (this.code === "key_taken" && !out.key) {
      out.key = "Key is already in use."
    }
    return out
  }
}

/** The API words messages to follow the field name: "is required" becomes "Name is required." */
function sentenceFor(field: string, message: string): string {
  const label = field.charAt(0).toUpperCase() + field.slice(1)
  const text = `${label} ${message.trim()}`
  return /[.!?]$/.test(text) ? text : `${text}.`
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

type Query = Record<string, string | number | boolean | undefined | null>

async function request<T>(
  method: string,
  path: string,
  options: { query?: Query; body?: unknown; file?: Blob } = {}
): Promise<T> {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(name, String(value))
    }
  }
  const url = `/api${path}${search.size ? `?${search}` : ""}`

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(options.file
          ? { "Content-Type": options.file.type || "application/octet-stream" }
          : options.body === undefined
            ? {}
            : { "Content-Type": "application/json" }),
      },
      body:
        options.file ??
        (options.body === undefined ? undefined : JSON.stringify(options.body)),
    })
  } catch {
    throw new ApiError({
      status: 0,
      code: "network",
      detail: "The server could not be reached.",
    })
  }

  if (!response.ok) throw new ApiError(await problemOf(response))
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

async function problemOf(response: Response): Promise<Problem> {
  const fallback: Problem = {
    status: response.status,
    code: "http_error",
    detail: `The server answered ${response.status}${response.statusText ? ` ${response.statusText}` : ""}.`,
  }
  try {
    const body = (await response.json()) as Partial<Problem> | null
    if (body && typeof body.code === "string") {
      return {
        ...body,
        status: response.status,
        code: body.code,
        detail: body.detail || fallback.detail,
      }
    }
  } catch {
    // Not JSON: a proxy's error page, for example.
  }
  return fallback
}

export type ListParams = {
  page?: number
  size?: number
  /** For example `name,asc`. */
  sort?: string
  q?: string
  ids?: string[]
  /** People and software systems: only the external ones (true) or the internal ones (false). */
  external?: boolean
  /** Elements: only those of this kind. */
  kind?: string
  /** Elements: only what sits directly inside this element. */
  parent?: string
  /** Elements: only the members of this group. */
  group?: string
  /** Relationships: only those that start here, end here, or either. */
  source?: string
  target?: string
  element?: string
}

export const MAX_PAGE_SIZE = 200

function listQuery(params: ListParams): Query {
  return {
    page: params.page,
    size: params.size,
    sort: params.sort,
    q: params.q,
    ids: params.ids?.join(","),
    external: params.external,
    kind: params.kind,
    parent: params.parent,
    group: params.group,
    source: params.source,
    target: params.target,
    element: params.element,
  }
}

/** Reads every page of a list. Meant for the workspace screen, which shows a whole model. */
export async function listAll<T>(
  list: (params: ListParams) => Promise<Page<T>>,
  params: ListParams = {}
): Promise<T[]> {
  const items: T[] = []
  for (let page = 1; ; page++) {
    const result = await list({ ...params, page, size: MAX_PAGE_SIZE })
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) return items
  }
}

const enc = encodeURIComponent

/** List, read, create, update and delete for one list of a workspace's model. */
function records<T, C = unknown, U = unknown>(
  workspace: string,
  resource: string
) {
  const base = `/workspaces/${enc(workspace)}/model/${resource}`
  return {
    list: (params: ListParams = {}) =>
      request<Page<T>>("GET", base, { query: listQuery(params) }),
    get: (id: string) => request<T>("GET", `${base}/${enc(id)}`),
    create: (body: C) => request<T>("POST", base, { body }),
    update: (id: string, body: U) =>
      request<T>("PUT", `${base}/${enc(id)}`, { body }),
    remove: (id: string) => request<void>("DELETE", `${base}/${enc(id)}`),
  }
}

export const api = {
  info: () => request<Info>("GET", "/info"),

  workspaces: {
    list: (params: ListParams = {}) =>
      request<Page<Workspace>>("GET", "/workspaces", {
        query: listQuery(params),
      }),
    get: (key: string) => request<Workspace>("GET", `/workspaces/${enc(key)}`),
    create: (body: WorkspaceCreate) =>
      request<Workspace>("POST", "/workspaces", { body }),
    update: (key: string, body: WorkspaceUpdate) =>
      request<Workspace>("PUT", `/workspaces/${enc(key)}`, { body }),
    remove: (key: string) => request<void>("DELETE", `/workspaces/${enc(key)}`),
  },

  elements: (workspace: string, collection: ElementCollection) =>
    records<Element, ElementCreate, ElementUpdate>(workspace, collection),

  /**
   * Any list of a workspace's model, by the last part of its path. For callers such as
   * the admin that treat them all alike; the typed entries beside this one are the same.
   */
  records,

  /** The model of a workspace as a whole, and its elements of any kind, to read. */
  model: (workspace: string) => {
    const base = `/workspaces/${enc(workspace)}/model`
    return {
      read: () => request<Model>("GET", base),
      /** Checks the workspace: broken invariants and advice about its model and views. */
      health: () => request<HealthReport>("GET", `${base}/health`),
      elements: {
        list: (params: ListParams = {}) =>
          request<Page<Element>>("GET", `${base}/elements`, {
            query: listQuery(params),
          }),
      },
    }
  },

  environments: (workspace: string) =>
    records<DeploymentEnvironment, EnvironmentCreate, EnvironmentUpdate>(
      workspace,
      "deployment-environments"
    ),

  groups: (workspace: string) =>
    records<Group, GroupCreate, GroupUpdate>(workspace, "groups"),

  relationships: (workspace: string) =>
    records<Relationship, RelationshipCreate, RelationshipUpdate>(
      workspace,
      "relationships"
    ),

  /** The technology catalogue of a workspace. */
  technologies: (workspace: string) => {
    const base = `/workspaces/${enc(workspace)}/technologies`
    const list = (params: ListParams = {}) =>
      request<Page<Technology>>("GET", base, { query: listQuery(params) })
    return {
      list,
      listAll: () => listAll(list),
      get: (id: string) => request<Technology>("GET", `${base}/${enc(id)}`),
      create: (body: TechnologyCreate) =>
        request<Technology>("POST", base, { body }),
      update: (id: string, body: TechnologyUpdate) =>
        request<Technology>("PUT", `${base}/${enc(id)}`, { body }),
      /** Refused with `technology_in_use` while anything has it. */
      remove: (id: string) => request<void>("DELETE", `${base}/${enc(id)}`),
      /** Every element and relationship with the technologies it has directly. */
      owners: async () =>
        (await request<{ owners: TechnologyOwner[] }>("GET", `${base}/usage`))
          .owners,
      /** Merges `sources` into the technology `id`; with `dryRun` it only says what would change. */
      merge: (id: string, body: TechnologyMergeRequest) =>
        request<TechnologyMerge>("POST", `${base}/${enc(id)}/merge`, { body }),
      /** The technologies Ruedi can suggest that the catalogue does not have yet. */
      starters: async () =>
        (await request<{ items: Starter[] }>("GET", `${base}/starters`)).items,
      /** Adds a starter as a technology; answers the one the catalogue already has if it does. */
      addStarter: (key: string) =>
        request<Technology>("POST", `${base}/starters/${enc(key)}`),
      /** Uploads a PNG or JPEG picture; its `icon` is then a technology's to take. */
      uploadIcon: (file: Blob) =>
        request<UploadedIcon>("POST", `${base}/icons`, { file }),
    }
  },

  /** The logos that ship with Ruedi, a page at a time. */
  icons: (params: { q?: string; page?: number; size?: number } = {}) =>
    request<Page<LibraryIcon>>("GET", "/technology-icons", { query: params }),

  /** Where this deployment keeps uploaded files. `test` tries the directory now. */
  storage: {
    get: () => request<StorageInfo>("GET", "/admin/storage"),
    test: () => request<StorageInfo>("POST", "/admin/storage/test"),
  },

  /** The views of a workspace. Every call that changes a view answers with it in full. */
  views: (workspace: string) => {
    const base = `/workspaces/${enc(workspace)}/views`
    const one = (id: string) => `${base}/${enc(id)}`
    const list = (params: ListParams = {}) =>
      request<Page<View>>("GET", base, { query: listQuery(params) })
    return {
      list,
      listAll: (params: ListParams = {}) => listAll(list, params),
      get: (id: string) => request<ViewDetail>("GET", one(id)),
      create: (body: ViewCreate) => request<ViewDetail>("POST", base, { body }),
      update: (id: string, body: ViewUpdate) =>
        request<ViewDetail>("PUT", one(id), { body }),
      remove: (id: string) => request<void>("DELETE", one(id)),
      /** Puts elements on the view, or, with `move`, only moves the ones that are there. */
      place: (
        id: string,
        body: {
          elements: { element: string; x?: number; y?: number }[]
          move?: boolean
        }
      ) => request<ViewDetail>("PUT", `${one(id)}/elements`, { body }),
      removeElements: (id: string, ids: string[]) =>
        request<ViewDetail>("DELETE", `${one(id)}/elements`, {
          query: { ids: ids.join(",") },
        }),
      arrange: (id: string) =>
        request<ViewDetail>("POST", `${one(id)}/arrange`),
      catchUp: (id: string, body: CatchUp) =>
        request<ViewDetail>("POST", `${one(id)}/catch-up`, { body }),
      /** `null` puts a side back to automatic. */
      attach: (
        id: string,
        relationship: string,
        body: { sourceSide: Side | null; targetSide: Side | null }
      ) =>
        request<ViewDetail>(
          "PUT",
          `${one(id)}/relationships/${enc(relationship)}`,
          { body }
        ),
    }
  },
}
