import type { components } from "./schema"

type Schemas = components["schemas"]

export type Kind = Schemas["Kind"]
export type Location = Schemas["Location"]

export type Info = Schemas["Info"]
export type Workspace = Schemas["Workspace"]
export type WorkspaceCreate = Schemas["WorkspaceCreate"]
export type WorkspaceUpdate = Schemas["WorkspaceUpdate"]

export type Element = Schemas["Element"]
export type ElementCreate = Schemas["ElementCreate"]
export type ElementUpdate = Schemas["ElementUpdate"]

export type Relationship = Schemas["Relationship"]
export type RelationshipCreate = Schemas["RelationshipCreate"]
export type RelationshipUpdate = Schemas["RelationshipUpdate"]

export type Group = Schemas["Group"]
export type GroupCreate = Schemas["GroupCreate"]
export type GroupUpdate = Schemas["GroupUpdate"]

export type DeploymentEnvironment = Schemas["DeploymentEnvironment"]
export type EnvironmentCreate = Schemas["EnvironmentCreate"]
export type EnvironmentUpdate = Schemas["EnvironmentUpdate"]

/** Everything in the model of one workspace, as `GET /model` returns it. */
export type Model = Schemas["Model"]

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

/** The element lists of a workspace, named as in the API's paths. */
export type ElementCollection =
  | "people"
  | "software-systems"
  | "containers"
  | "components"
  | "deployment-nodes"
  | "infrastructure-nodes"
  | "software-system-instances"
  | "container-instances"

export const COLLECTION_OF: Record<Kind, ElementCollection> = {
  person: "people",
  software_system: "software-systems",
  container: "containers",
  component: "components",
  deployment_node: "deployment-nodes",
  infrastructure_node: "infrastructure-nodes",
  software_system_instance: "software-system-instances",
  container_instance: "container-instances",
}

export const LOCATIONS: Location[] = ["internal", "external"]
