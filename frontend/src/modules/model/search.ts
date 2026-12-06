import { api } from "@/api/client"
import { modulePath, type SearchHit } from "@/shell/module"
import { KINDS } from "./kinds"

const HITS_PER_KIND = 5

/** People and software systems whose name contains the query. */
export async function searchModel(
  workspace: string,
  query: string
): Promise<SearchHit[]> {
  const perKind = await Promise.all(
    KINDS.map(async (info) => {
      const page = await api
        .elements(workspace, info.collection)
        .list({ q: query, size: HITS_PER_KIND, sort: "name,asc" })
      return page.items.map((element) => ({
        id: element.id,
        label: element.name,
        hint: `${info.singular} · ${element.location}`,
        to: `${modulePath(workspace, "model")}?element=${element.id}`,
      }))
    })
  )
  return perKind.flat()
}
