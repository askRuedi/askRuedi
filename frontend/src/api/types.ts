import type { components } from "./schema"

type Schemas = components["schemas"]

// The OpenAPI document lists the enum constants in upper case (PERSON, INTERNAL), but the
// API reads and writes them in lower case. Lowercase<> keeps these derived from the
// generated types and becomes a no-op once the document states the wire values.
export type Kind = Lowercase<Schemas["Kind"]>
export type Location = Lowercase<Schemas["Location"]>

export type Info = Schemas["Info"]
export type Workspace = Schemas["Workspace"]
export type WorkspaceCreate = Schemas["WorkspaceCreate"]
export type WorkspaceUpdate = Schemas["WorkspaceUpdate"]

export type Element = Omit<Schemas["Element"], "kind" | "location"> & {
  kind: Kind
  location: Location
}
export type ElementCreate = Omit<Schemas["ElementCreate"], "location"> & {
  location?: Location
}
export type ElementUpdate = Omit<
  Schemas["ElementUpdate"],
  "kind" | "location"
> & { kind?: Kind | null; location: Location }

export type Page<T> = { items: T[]; total: number; page: number; size: number }

export type FieldError = { field: string; message: string }

/** The body of every error response. The OpenAPI document does not describe it. */
export type Problem = {
  type?: string
  title?: string
  status: number
  detail: string
  code: string
  errors?: FieldError[]
  /** With `stale_version`: the record as it is now. */
  current?: unknown
  /** With `key_taken`: a key that is free. */
  suggestion?: string | null
}

/** The two element lists of a workspace, named as in the API's paths. */
export type ElementCollection = "people" | "software-systems"

export const COLLECTION_OF: Record<Kind, ElementCollection> = {
  person: "people",
  software_system: "software-systems",
}

export const LOCATIONS: Location[] = ["internal", "external"]
