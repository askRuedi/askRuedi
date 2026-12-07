import { api } from "@/api/client"
import { modulePath, type SearchHit } from "@/shell/module"
import { containerTypeInfo, kindInfo } from "./kinds"

const HITS = 10

/** Elements of any kind whose name contains the query. */
export async function searchModel(
  workspace: string,
  query: string
): Promise<SearchHit[]> {
  const page = await api
    .model(workspace)
    .elements.list({ q: query, size: HITS, sort: "name,asc" })
  return page.items.map((element) => ({
    id: element.id,
    label: element.name,
    hint: [
      kindInfo(element.kind)?.singular,
      containerTypeInfo(element.containerType)?.label ??
        element.technology ??
        (element.external == null
          ? undefined
          : element.external
            ? "external"
            : "internal"),
    ]
      .filter(Boolean)
      .join(" · "),
    to: `${modulePath(workspace, "model")}?element=${element.id}`,
  }))
}
