import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { api } from "@/api/client"
import type {
  Technology,
  TechnologyCreate,
  TechnologyMergeRequest,
} from "@/api/types"

const key = (workspace: string) =>
  ["workspaces", workspace, "technologies"] as const

/**
 * The whole catalogue of a workspace, by name. Like every query here it is read again when
 * the window gets the focus back, which is how a change made by an agent arrives.
 */
export function useTechnologies(workspace: string) {
  return useQuery({
    queryKey: key(workspace),
    queryFn: () => api.technologies(workspace).listAll(),
    retry: false,
  })
}

/**
 * Every element and relationship of the workspace with its technologies. Its key lies under
 * the catalogue's, so it is read again whenever the catalogue is: after every change to a
 * technology or to an owner's list.
 */
export function useOwners(workspace: string) {
  return useQuery({
    queryKey: [...key(workspace), "owners"],
    queryFn: () => api.technologies(workspace).owners(),
    retry: false,
  })
}

/**
 * The technologies Ruedi can suggest that this workspace does not have yet. The list is
 * short and ships with the application, so it is read whole and searched here: typing asks
 * the server nothing. Its key lies under the catalogue's, so a technology that is added,
 * renamed or deleted changes what is suggested at once.
 */
export function useStarters(workspace: string) {
  return useQuery({
    queryKey: [...key(workspace), "starters"],
    queryFn: () => api.technologies(workspace).starters(),
    retry: false,
  })
}

/** For the modules that assign technologies: the usage figures follow what they change. */
export function refreshTechnologies(client: QueryClient, workspace: string) {
  return client.invalidateQueries({ queryKey: key(workspace) })
}

/**
 * Create, update and delete. Each reads the catalogue again and has everything else about
 * the workspace read again too: a new name shows on every element and line that has the
 * technology. Only the catalogue is waited for.
 */
export function useTechnologyMutations(workspace: string) {
  const client = useQueryClient()
  const technologies = api.technologies(workspace)
  const refresh = async () => {
    await refreshTechnologies(client, workspace)
    void client.invalidateQueries({ queryKey: ["workspaces", workspace] })
    void client.invalidateQueries({ queryKey: ["search", workspace] })
  }
  return {
    refresh,
    create: useMutation({
      mutationFn: (body: TechnologyCreate) => technologies.create(body),
      onSuccess: refresh,
    }),
    /** Adds a suggested technology; the answer is the workspace's own entry, new or already there. */
    addStarter: useMutation({
      mutationFn: (starter: string) => technologies.addStarter(starter),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (technology: Technology) =>
        technologies.update(technology.id, technology),
      onSuccess: refresh,
    }),
    merge: useMutation({
      mutationFn: ({
        target,
        ...body
      }: TechnologyMergeRequest & { target: string }) =>
        technologies.merge(target, body),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (technology: Technology) =>
        technologies.remove(technology.id),
      onSuccess: refresh,
    }),
  }
}
