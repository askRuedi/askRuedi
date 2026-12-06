import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, listAll } from "@/api/client"
import type {
  Element,
  ElementCollection,
  ElementCreate,
  ElementUpdate,
} from "@/api/types"

const elementsKey = (workspace: string, collection: ElementCollection) =>
  ["workspaces", workspace, collection] as const

/** Every element of one kind in a workspace, by name. */
export function useElements(workspace: string, collection: ElementCollection) {
  return useQuery({
    queryKey: elementsKey(workspace, collection),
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
    client.invalidateQueries({ queryKey: elementsKey(workspace, collection) })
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
