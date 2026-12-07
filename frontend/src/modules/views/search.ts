import { api } from "@/api/client"
import type { View } from "@/api/types"
import type { SearchHit } from "@/shell/module"
import { KIND_LABEL } from "./kinds"
import { viewHref } from "./useViews"

const HITS = 10

/** A view as a hit: its name, and its kind and scope as the hint. */
export function viewHit(
  workspace: string,
  view: View,
  scopeName?: string
): SearchHit {
  return {
    id: view.id,
    label: view.name,
    hint: [KIND_LABEL[view.kind], scopeName].filter(Boolean).join(" · "),
    to: viewHref(workspace, view.id),
  }
}

/** Views whose name contains the query. */
export async function searchViews(
  workspace: string,
  query: string
): Promise<SearchHit[]> {
  const page = await api
    .views(workspace)
    .list({ q: query, size: HITS, sort: "name,asc" })
  // The scopes' names come from the model; it is read only when a hit has a scope.
  const names = page.items.some((v) => v.scope !== null)
    ? new Map(
        (await api.model(workspace).read()).elements.map((e) => [e.id, e.name])
      )
    : new Map<string, string>()
  return page.items.map((view) =>
    viewHit(workspace, view, view.scope ? names.get(view.scope) : undefined)
  )
}
