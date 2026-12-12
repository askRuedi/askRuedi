import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useEffect, useMemo, useRef } from "react"

import { api } from "@/api/client"
import type {
  CatchUp,
  LineLayout,
  View,
  ViewCreate,
  ViewDetail,
  ViewLayout,
} from "@/api/types"
import { recheck, useModelData } from "../model/queries"

/** Everything the module has cached for a workspace. */
export const viewsKey = (workspace: string) =>
  ["workspaces", workspace, "views"] as const

const listKey = (workspace: string) => [...viewsKey(workspace), "list"] as const
const detailKey = (workspace: string, id: string) =>
  [...viewsKey(workspace), "view", id] as const

/**
 * What the panes read of the views. Always stale, whatever the app's default: the model is
 * followed only while Views is shown, so a view shown again must be read again.
 */
const VIEW_READ = { staleTime: 0, retry: false } as const

/** The workspace's views, without their contents. */
export const listQuery = (workspace: string) => ({
  ...VIEW_READ,
  queryKey: listKey(workspace),
  queryFn: () => api.views(workspace).listAll(),
})

/** The views that show an element or are scoped to it, kept under the list's key. */
export const viewsOfQuery = (workspace: string, element: string) => ({
  ...VIEW_READ,
  queryKey: [...listKey(workspace), { element }],
  queryFn: () => api.views(workspace).listAll({ element, sort: "name,asc" }),
})

/** One view in full. */
export const viewQuery = (workspace: string, id: string) => ({
  ...VIEW_READ,
  queryKey: detailKey(workspace, id),
  queryFn: () => api.views(workspace).get(id),
})

/** The workspace's views, without their contents. */
export function useViewList(workspace: string) {
  return useQuery(listQuery(workspace))
}

/**
 * The views that show an element or are scoped to it. Kept under the list's key, so whatever
 * reloads the list reloads this too.
 */
export function useViewsOf(workspace: string, element: string) {
  return useQuery(viewsOfQuery(workspace, element))
}

/** One view in full; nothing is read while `id` is null. */
export function useViewData(workspace: string, id: string | null) {
  return useQuery({ ...viewQuery(workspace, id ?? ""), enabled: id !== null })
}

/**
 * Whether the model has news since it was last seen. `dataUpdatedAt` is 0 until there is
 * data, so the first load is not news: only a later, newer answer is.
 */
export function modelChanged(seen: number, now: number): boolean {
  return seen > 0 && now > seen
}

/**
 * A view shows the model, so it follows it: whenever the model has new data, the open view
 * and the list are read again. Mount it once, where the module is shown.
 */
export function useFollowModel(workspace: string) {
  const client = useQueryClient()
  const { dataUpdatedAt } = useModelData(workspace)
  const seen = useRef(dataUpdatedAt)
  useEffect(() => {
    if (modelChanged(seen.current, dataUpdatedAt)) {
      void client.invalidateQueries({ queryKey: viewsKey(workspace) })
    }
    seen.current = dataUpdatedAt
  }, [client, workspace, dataUpdatedAt])
}

/**
 * Writes the answer of a call into the cache, so the panes show it without a second read. A
 * read of the view under way is cancelled first: arriving late, it would put an older view
 * back. Cancelling is synchronous; the cancelled read keeps nothing it learns.
 */
export function keep(client: QueryClient, workspace: string, view: ViewDetail) {
  const key = detailKey(workspace, view.id)
  void client.cancelQueries({ queryKey: key, exact: true })
  client.setQueryData(key, view)
}

/**
 * Writes the answer of a call into the cache. When the call changed which elements are on
 * the view, the list is read again too, and with it the Views of an element in Model.
 */
export function answered(
  client: QueryClient,
  workspace: string,
  view: ViewDetail,
  elementsChanged: boolean
) {
  keep(client, workspace, view)
  if (!elementsChanged) return Promise.resolve()
  // What a view shows is part of what Model's health check looks at.
  void recheck(client, workspace)
  return client.invalidateQueries({ queryKey: listKey(workspace) })
}

/**
 * A view as it is now, learned without changing it (a form's Reload): the open view and the
 * list both show it, so no pane disagrees with the form.
 */
export function viewReloaded(
  client: QueryClient,
  workspace: string,
  view: ViewDetail
) {
  return answered(client, workspace, view, true)
}

/**
 * Everything that changes a view. A call that answers with the view writes it into the cache;
 * creating, renaming and deleting reload the list, and so does a call that changes which
 * elements are on a view (a move alone does not).
 */
export function useViewMutations(workspace: string) {
  const client = useQueryClient()
  const views = api.views(workspace)
  const refreshList = () =>
    client.invalidateQueries({ queryKey: listKey(workspace) })
  const answers = (view: ViewDetail) => keep(client, workspace, view)
  const answersAndList = (view: ViewDetail) =>
    viewReloaded(client, workspace, view)
  return {
    reloaded: answersAndList,
    /** Reads a view again; a read already under way is dropped, so the answer is the latest. */
    reread: (id: string) =>
      client.invalidateQueries({ queryKey: detailKey(workspace, id) }),
    create: useMutation({
      mutationFn: (body: ViewCreate) => views.create(body),
      onSuccess: answersAndList,
    }),
    update: useMutation({
      mutationFn: (
        view: Pick<View, "id" | "name" | "description" | "version">
      ) =>
        views.update(view.id, {
          name: view.name,
          description: view.description,
          version: view.version,
        }),
      onSuccess: answersAndList,
    }),
    /**
     * Deletes a view. `leave` runs first, before the cached view is dropped: the address
     * must stop naming the view, or the open pane reads it again and finds it gone.
     */
    remove: useMutation({
      mutationFn: (args: { view: Pick<View, "id">; leave?: () => void }) =>
        views.remove(args.view.id),
      onSuccess: (_, { view, leave }) => {
        leave?.()
        client.removeQueries({ queryKey: detailKey(workspace, view.id) })
        void recheck(client, workspace)
        return refreshList()
      },
    }),
    place: useMutation({
      mutationFn: (args: {
        id: string
        elements: { element: string; x?: number; y?: number }[]
        move?: boolean
      }) => views.place(args.id, { elements: args.elements, move: args.move }),
      onSuccess: (view, args) => answered(client, workspace, view, !args.move),
    }),
    removeElements: useMutation({
      mutationFn: (args: { id: string; ids: string[] }) =>
        views.removeElements(args.id, args.ids),
      onSuccess: answersAndList,
    }),
    arrange: useMutation({
      mutationFn: (id: string) => views.arrange(id),
      onSuccess: answers,
    }),
    catchUp: useMutation({
      mutationFn: (args: { id: string; body: CatchUp }) =>
        views.catchUp(args.id, args.body),
      onSuccess: answersAndList,
    }),
    attach: useMutation({
      mutationFn: ({
        id,
        relationship,
        ...layout
      }: { id: string; relationship: string } & LineLayout) =>
        views.attach(id, relationship, layout),
      onSuccess: answers,
    }),
    restore: useMutation({
      mutationFn: (args: { id: string; layout: ViewLayout }) =>
        views.restore(args.id, args.layout),
      onSuccess: answersAndList,
    }),
  }
}

/** Where a card was dropped, in whole pixels. */
export type Move = { element: string; x: number; y: number }

/**
 * Sends moves one after the other: the next goes when the one before is answered, failed or
 * not. Each call's promise settles with its own answer. `place` is what sends one.
 */
export function moveQueue<T>(
  place: (body: { elements: Move[]; move: true }) => Promise<T>
): (moves: Move[]) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve()
  return (moves) => {
    const sent = last.then(() => place({ elements: moves, move: true }))
    last = sent.catch(() => undefined)
    return sent
  }
}

/**
 * Sends moves one after the other, so that a second drag started before the first is answered
 * is not lost. Each answer is written into the cache. The returned promise rejects when that
 * move was refused; it resolves with the view as it was when the move was sent, if it was
 * known, and as the server answered.
 */
export function useMoveQueue(
  workspace: string,
  viewId: string
): (
  moves: Move[]
) => Promise<{ before: ViewDetail | undefined; after: ViewDetail }> {
  const client = useQueryClient()
  return useMemo(
    () =>
      moveQueue(async (body) => {
        const before = client.getQueryData<ViewDetail>(
          detailKey(workspace, viewId)
        )
        const after = await api.views(workspace).place(viewId, body)
        keep(client, workspace, after)
        return { before, after }
      }),
    [client, workspace, viewId]
  )
}
