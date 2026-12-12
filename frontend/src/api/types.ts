import type { components } from "./schema"

type Schemas = components["schemas"]

export type Kind = Schemas["Kind"]
export type ContainerType = Schemas["ContainerType"]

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
export type BaseColour = Schemas["BaseColour"]
export type GroupCreate = Schemas["GroupCreate"]
export type GroupUpdate = Schemas["GroupUpdate"]

export type DeploymentEnvironment = Schemas["DeploymentEnvironment"]
export type EnvironmentCreate = Schemas["EnvironmentCreate"]
export type EnvironmentUpdate = Schemas["EnvironmentUpdate"]

/** Everything in the model of one workspace, as `GET /model` returns it. */
export type Model = Schemas["Model"]

export type Severity = Schemas["Severity"]
/** One thing the health check looks for, with why and what to do about it. */
export type HealthRule = Schemas["HealthRule"]
/** One place where a rule applies. Its id is the same on every check. */
export type Finding = Schemas["Finding"]
/** The outcome of one check of a workspace, as `GET /model/health` returns it. */
export type HealthReport = Schemas["HealthReport"]

export type ViewKind = Schemas["ViewKind"]
export type Side = Schemas["Side"]
/** A view without its contents, as the list gives it. */
export type View = Schemas["View"]
/** A view in full: its cards, lines and what is pending. */
export type ViewDetail = Schemas["ViewDetail"]
export type ViewElement = Schemas["ViewElement"]
export type ViewLine = Schemas["ViewLine"]
export type Pending = Schemas["Pending"]
/** How one line runs on a view; without one it runs as every line does. */
export type Routing = Schemas["Routing"]
/**
 * Where a line attaches to its two cards and how it runs. A point is a side and how far
 * along it in percent; whatever is null is automatic.
 */
export type LineLayout = {
  sourceSide: Side | null
  sourceAt: number | null
  targetSide: Side | null
  targetAt: number | null
  routing: Routing | null
}
/** A whole layout: the cards of a view with their positions, and its lines that are not automatic. */
export type ViewLayout = {
  elements: { element: string; x: number; y: number }[]
  lines: ({ relationship: string } & LineLayout)[]
}
export type ViewCreate = Schemas["ViewCreate"]
export type ViewUpdate = Schemas["ViewUpdate"]
/** What to do with each list the notice reports; a list left out stays as it is. */
export type CatchUp = {
  add?: "accept" | "dismiss"
  remove?: "accept" | "dismiss"
  conflicts?: "accept"
}

/** One entry of a workspace's technology catalogue, with how many elements and relationships have it. */
export type Technology = Schemas["Technology"]
export type TechnologyCreate = Schemas["TechnologyCreate"]
export type TechnologyUpdate = Schemas["TechnologyUpdate"]
/** An element or a relationship as the catalogue sees it, with the technologies it has directly. */
export type TechnologyOwner = Schemas["TechnologyOwner"]
export type TechnologyMergeRequest = Schemas["TechnologyMergeRequest"]
/** What a merge changes, or with `merged` what it changed. */
export type TechnologyMerge = Schemas["TechnologyMerge"]

/** A technology Ruedi can suggest: it ships with the application and becomes a technology when added. */
export type Starter = Schemas["Starter"]
/** A logo of the icon library. Its `icon` is what a technology takes as its icon. */
export type LibraryIcon = Schemas["LibraryIcon"]
export type UploadedIcon = Schemas["UploadedIcon"]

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
