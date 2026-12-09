import { useNavigate, useSearchParams } from "react-router-dom"

import type {
  DeploymentEnvironment,
  Element,
  Group,
  Kind,
  Model,
  Relationship,
} from "@/api/types"
import { kindInfo } from "./kinds"
import { useModelData } from "./queries"

/** What can be created from the address: an element of a kind, a relationship, a group or an environment. */
export type NewWhat = Kind | "relationship" | "group" | "environment"

/** What the address can select. */
export type Selectable = "element" | "relationship" | "group" | "environment"

/** What the details pane shows. It is read from the address, so a link can point at it. */
export type Selection =
  | { type: "none" }
  | { type: "element"; element: Element }
  | { type: "relationship"; relationship: Relationship }
  | { type: "group"; group: Group }
  | { type: "environment"; environment: DeploymentEnvironment }
  | {
      type: "new"
      what: NewWhat
      /** Where a new element or group goes. */
      parent?: string
      external?: boolean
      /** The group a new element starts in. */
      group?: string
      /** The deployment environment a new deployment node stands in. */
      environment?: string
      /** Where a new relationship starts. */
      source?: string
    }
  /** The address names something the model no longer has. */
  | { type: "missing"; what: Selectable }

/**
 * What the middle pane is about: the whole model, or one element with what is inside it.
 * It is set by the tree; what is selected in the middle pane is inspected without changing it.
 */
export type Scope =
  | { type: "root" }
  | { type: "element"; element: Element }
  /** The address names an element the model no longer has. */
  | { type: "missing" }

/** The pages across the whole workspace: every element, every relationship, or what the health check finds. */
export type Inventory = "elements" | "relationships" | "health"

/**
 * `?all=elements`, `?all=relationships` and `?all=health` name a page across the workspace;
 * `?all=health&finding=<id>` selects one finding of the health check. Such a page is a place
 * at the root of the model, so an address that also names a scope is about that scope.
 */
export function inventoryOf(search: URLSearchParams): Inventory | null {
  const all = search.get("all")
  return !search.get("scope") &&
    (all === "elements" || all === "relationships" || all === "health")
    ? all
    : null
}

/** The part of Model's address after the `?` for a list across the workspace and what is selected in it. */
export function inventoryHref(
  inventory: Inventory,
  selected?: Record<string, string>
): string {
  return `?${new URLSearchParams({ all: inventory, ...selected })}`
}

/**
 * `?element=<id>`, `?relationship=<id>` and `?group=<id>` select. `?new=<kind>` starts a
 * new element, with `&parent=<id>`, `&external=true` or `&group=<id>`;
 * `?new=relationship&source=<id>` a relationship; `?new=group&parent=<id>` a group;
 * `?new=environment` a deployment environment, and `?new=deployment_node&environment=<id>`
 * a node at its top. `?environment=<id>` selects an environment.
 */
export function selectionOf(
  model: Model | undefined,
  search: URLSearchParams
): Selection {
  if (!model) return { type: "none" }

  const fresh = search.get("new")
  if (fresh) {
    if (fresh === "relationship") {
      return {
        type: "new",
        what: fresh,
        source: search.get("source") ?? undefined,
      }
    }
    const parent = search.get("parent") ?? undefined
    if (fresh === "group") return { type: "new", what: fresh, parent }
    if (fresh === "environment") return { type: "new", what: fresh }
    const kind = kindInfo(fresh)?.kind
    if (!kind) return { type: "none" }
    return {
      type: "new",
      what: kind,
      parent,
      external: search.get("external") === "true" ? true : undefined,
      group: search.get("group") ?? undefined,
      environment: search.get("environment") ?? undefined,
    }
  }

  const elementId = search.get("element")
  if (elementId) {
    const element = model.elements.find((e) => e.id === elementId)
    return element
      ? { type: "element", element }
      : { type: "missing", what: "element" }
  }

  const relationshipId = search.get("relationship")
  if (relationshipId) {
    const relationship = model.relationships.find(
      (r) => r.id === relationshipId
    )
    return relationship
      ? { type: "relationship", relationship }
      : { type: "missing", what: "relationship" }
  }

  const groupId = search.get("group")
  if (groupId) {
    const group = model.groups.find((g) => g.id === groupId)
    return group ? { type: "group", group } : { type: "missing", what: "group" }
  }

  const environmentId = search.get("environment")
  if (environmentId) {
    const environment = model.deploymentEnvironments.find(
      (e) => e.id === environmentId
    )
    return environment
      ? { type: "environment", environment }
      : { type: "missing", what: "environment" }
  }

  return { type: "none" }
}

/**
 * `?scope=<id>` names the scope. An address without it, such as a link from Views or from the
 * search, still lands somewhere sensible: an element is shown where it sits (inside its
 * parent, or on its own at the top), a relationship at the element it starts from, and
 * something new where it will go.
 */
export function scopeOf(
  model: Model | undefined,
  search: URLSearchParams,
  selection: Selection
): Scope {
  if (!model) return { type: "root" }
  const find = (id: string | null | undefined) =>
    id ? model.elements.find((e) => e.id === id) : undefined
  const named = search.get("scope")
  if (named) {
    const element = find(named)
    return element ? { type: "element", element } : { type: "missing" }
  }
  // What is picked in a list across the workspace is inspected there; the list stays.
  if (inventoryOf(search)) return { type: "root" }
  const at = (element: Element | undefined): Scope => {
    const scope = find(element?.parent) ?? element
    return scope ? { type: "element", element: scope } : { type: "root" }
  }
  const inside = (id: string | null | undefined): Scope => {
    const element = find(id)
    return element ? { type: "element", element } : { type: "root" }
  }
  switch (selection.type) {
    case "element":
      return at(selection.element)
    case "relationship":
      return inside(selection.relationship.source)
    case "group":
      return inside(selection.group.parent)
    case "new":
      return inside(
        selection.what === "relationship" ? selection.source : selection.parent
      )
    default:
      return { type: "root" }
  }
}

/**
 * What the details pane shows: the selection, or the scope itself while nothing else is
 * selected.
 */
export function inspectedOf(selection: Selection, scope: Scope): Selection {
  return selection.type === "none" && scope.type === "element"
    ? { type: "element", element: scope.element }
    : selection
}

/** `<type>:<id>` of the selection, as the tree marks it. */
export function selectedKeyOf(selection: Selection): string | null {
  if (selection.type === "element") return `element:${selection.element.id}`
  if (selection.type === "group") return `group:${selection.group.id}`
  if (selection.type === "environment") {
    return `environment:${selection.environment.id}`
  }
  return null
}

/**
 * The part of Model's address after the `?` for a scope, a tab of it and what is selected
 * there. Without a scope it is the address of the whole model.
 */
export function scopeHref(
  scope: string | null,
  tab?: string | null,
  selected?: Record<string, string>
): string {
  const params = new URLSearchParams()
  if (scope) params.set("scope", scope)
  if (scope && tab) params.set("tab", tab)
  for (const [key, value] of Object.entries(selected ?? {})) {
    params.set(key, value)
  }
  return `?${params}`
}

/** The model of a workspace, its scope and what is selected in it, shared by the module's three panes. */
export function useModel(workspace: string) {
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const query = useModelData(workspace)
  const selection = selectionOf(query.data, search)
  const scope = scopeOf(query.data, search, selection)
  const inventory = inventoryOf(search)
  // A selection is made within the list across the workspace, or the scope and the tab; they stay.
  const here = (selected?: Record<string, string>) =>
    inventory
      ? inventoryHref(inventory, selected)
      : scopeHref(
          scope.type === "element" ? scope.element.id : null,
          search.get("tab"),
          selected
        )
  return {
    model: query.data,
    loading: query.isPending,
    error: query.error,
    selection,
    scope,
    /** The list across the workspace the address names, if any. */
    inventory,
    /** The tab the address asks for; the middle pane decides whether the scope has it. */
    tab: search.get("tab"),
    /** The id of the finding the address selects on the health page. */
    finding: search.get("finding"),
    inspected: inspectedOf(selection, scope),
    selectedKey: selectedKeyOf(selection),
    /** The address of a selection within the current scope and tab. */
    here,
    select: (type: Selectable, id: string) => navigate(here({ [type]: id })),
    clear: () => navigate(here()),
    /** Opens another scope, or the whole model. */
    open: (scopeId: string | null) => navigate(scopeHref(scopeId)),
  }
}
