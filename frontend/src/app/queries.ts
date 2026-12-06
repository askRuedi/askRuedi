import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, listAll, MAX_PAGE_SIZE } from "@/api/client"
import type {
  Element,
  ElementCollection,
  ElementCreate,
  ElementUpdate,
  WorkspaceCreate,
  WorkspaceUpdate,
} from "@/api/types"

const keys = {
  info: ["info"] as const,
  workspaces: ["workspaces"] as const,
  workspace: (key: string) => ["workspaces", key] as const,
  elements: (workspace: string, collection: ElementCollection) =>
    ["workspaces", workspace, collection] as const,
}

export function useInfo() {
  return useQuery({ queryKey: keys.info, queryFn: api.info, staleTime: 60_000 })
}

/** The first 200 workspaces by name; `total` tells whether there are more. */
export function useWorkspaces() {
  return useQuery({
    queryKey: keys.workspaces,
    queryFn: () =>
      api.workspaces.list({ size: MAX_PAGE_SIZE, sort: "name,asc" }),
  })
}

export function useWorkspace(key: string) {
  return useQuery({
    queryKey: keys.workspace(key),
    queryFn: () => api.workspaces.get(key),
    retry: false,
  })
}

export function useCreateWorkspace() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: WorkspaceCreate) => api.workspaces.create(body),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.workspaces }),
  })
}

export function useUpdateWorkspace(key: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: WorkspaceUpdate) => api.workspaces.update(key, body),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.workspaces }),
  })
}

export function useDeleteWorkspace() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (key: string) => api.workspaces.remove(key),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.workspaces }),
  })
}

/** Every element of one kind in a workspace, by name. */
export function useElements(workspace: string, collection: ElementCollection) {
  return useQuery({
    queryKey: keys.elements(workspace, collection),
    queryFn: () =>
      listAll(api.elements(workspace, collection).list, { sort: "name,asc" }),
    retry: false,
  })
}

/** Create, update and delete for one element list; each refreshes that list. */
export function useElementMutations(
  workspace: string,
  collection: ElementCollection
) {
  const client = useQueryClient()
  const elements = api.elements(workspace, collection)
  const refresh = () =>
    client.invalidateQueries({ queryKey: keys.elements(workspace, collection) })
  return {
    refresh,
    create: useMutation({
      mutationFn: (body: ElementCreate) => elements.create(body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (body: ElementUpdate & { id: string }) =>
        elements.update(body.id, body),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (element: Element) => elements.remove(element.id),
      onSuccess: refresh,
    }),
  }
}
