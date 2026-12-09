import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { api } from "@/api/client"
import { refreshTechnologies } from "../technology/queries"
import {
  COLLECTION_OF,
  type DeploymentEnvironment,
  type Element,
  type ElementCreate,
  type ElementUpdate,
  type EnvironmentCreate,
  type Group,
  type GroupCreate,
  type Kind,
  type Relationship,
  type RelationshipCreate,
} from "@/api/types"

/**
 * The body of an element's update. An instance's name and description follow what it is an
 * instance of; the ones the form read may be out of date, so they stay out.
 */
export function updateBodyOf(element: Element): ElementUpdate {
  const body: ElementUpdate = { ...element }
  // The names follow the ids; only the ids are sent.
  delete body.technology
  if (!element.instanceOf) return body
  delete body.name
  delete body.description
  return body
}

const modelKey = (workspace: string) =>
  ["workspaces", workspace, "model"] as const

/** The whole model of a workspace. Every pane of the module reads from this one answer. */
export function useModelData(workspace: string) {
  return useQuery({
    queryKey: modelKey(workspace),
    queryFn: () => api.model(workspace).read(),
    retry: false,
  })
}

/** Beside the model's key, not under it: see `useRefresh`. */
const healthKey = (workspace: string) =>
  ["workspaces", workspace, "health"] as const

/**
 * The health check of a workspace. It is read again after every change to the model made
 * here, when Views says a view changed, and like every query when the window gets the
 * focus back, which is how a change made by an agent arrives.
 */
export function useHealth(workspace: string) {
  return useQuery({
    queryKey: healthKey(workspace),
    queryFn: () => api.model(workspace).health(),
    retry: false,
  })
}

/** For the other modules: what they changed may have changed what the check finds. */
export function recheck(client: QueryClient, workspace: string) {
  return client.invalidateQueries({ queryKey: healthKey(workspace) })
}

/**
 * Reads the model again and has it checked again; the catalogue too, whose usage figures
 * follow the model. Only the model is waited for: what a
 * form does after its save (select what it created, leave what it deleted) must not wait
 * for the check, or the form is gone before it happens.
 */
export function useRefresh(workspace: string) {
  const client = useQueryClient()
  return () => {
    void recheck(client, workspace)
    void refreshTechnologies(client, workspace)
    return client.invalidateQueries({ queryKey: modelKey(workspace) })
  }
}

/** Create, update and delete for elements of any kind; each reloads the model. */
export function useElementMutations(workspace: string) {
  const refresh = useRefresh(workspace)
  const of = (kind: Kind) => api.elements(workspace, COLLECTION_OF[kind])
  return {
    refresh,
    create: useMutation({
      mutationFn: ({ kind, body }: { kind: Kind; body: ElementCreate }) =>
        of(kind).create(body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (element: Element) =>
        of(element.kind).update(element.id, updateBodyOf(element)),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (element: Element) => of(element.kind).remove(element.id),
      onSuccess: refresh,
    }),
  }
}

/** Create, update and delete for relationships; each reloads the model. */
export function useRelationshipMutations(workspace: string) {
  const refresh = useRefresh(workspace)
  const relationships = api.relationships(workspace)
  return {
    refresh,
    create: useMutation({
      mutationFn: (body: RelationshipCreate) => relationships.create(body),
      onSuccess: refresh,
    }),
    update: useMutation({
      // The names follow the ids; only the ids are sent.
      mutationFn: (relationship: Relationship) =>
        relationships.update(relationship.id, {
          ...relationship,
          technology: undefined,
        }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (relationship: Relationship) =>
        relationships.remove(relationship.id),
      onSuccess: refresh,
    }),
  }
}

/** Create, rename and delete for groups; each reloads the model. */
export function useGroupMutations(workspace: string) {
  const refresh = useRefresh(workspace)
  const groups = api.groups(workspace)
  return {
    refresh,
    create: useMutation({
      mutationFn: (body: GroupCreate) => groups.create(body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (group: Group) => groups.update(group.id, group),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (group: Group) => groups.remove(group.id),
      onSuccess: refresh,
    }),
  }
}

/** Create, update and delete for deployment environments; each reloads the model. */
export function useEnvironmentMutations(workspace: string) {
  const refresh = useRefresh(workspace)
  const environments = api.environments(workspace)
  return {
    refresh,
    create: useMutation({
      mutationFn: (body: EnvironmentCreate) => environments.create(body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (environment: DeploymentEnvironment) =>
        environments.update(environment.id, environment),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (environment: DeploymentEnvironment) =>
        environments.remove(environment.id),
      onSuccess: refresh,
    }),
  }
}
