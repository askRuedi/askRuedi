import { useSearchParams } from "react-router-dom"

import type {
  DeploymentEnvironment,
  Element,
  Group,
  Kind,
  Location,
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
      location?: Location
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
 * `?element=<id>`, `?relationship=<id>` and `?group=<id>` select. `?new=<kind>` starts a
 * new element, with `&parent=<id>`, `&location=external` or `&group=<id>`;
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
      location: search.get("location") === "external" ? "external" : undefined,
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

/** `<type>:<id>` of the selection, as the tree marks it. */
export function selectedKeyOf(selection: Selection): string | null {
  if (selection.type === "element") return `element:${selection.element.id}`
  if (selection.type === "group") return `group:${selection.group.id}`
  if (selection.type === "environment") {
    return `environment:${selection.environment.id}`
  }
  return null
}

/** The model of a workspace and what is selected in it, shared by the module's three panes. */
export function useModel(workspace: string) {
  const [search, setSearch] = useSearchParams()
  const query = useModelData(workspace)
  const selection = selectionOf(query.data, search)
  return {
    model: query.data,
    loading: query.isPending,
    error: query.error,
    selection,
    selectedKey: selectedKeyOf(selection),
    select: (type: Selectable, id: string) => setSearch({ [type]: id }),
    clear: () => setSearch({}),
  }
}
