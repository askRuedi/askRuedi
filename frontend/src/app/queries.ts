import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, MAX_PAGE_SIZE } from "@/api/client"
import type { WorkspaceCreate, WorkspaceUpdate } from "@/api/types"

const keys = {
  info: ["info"] as const,
  workspaces: ["workspaces"] as const,
  workspace: (key: string) => ["workspaces", key] as const,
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
