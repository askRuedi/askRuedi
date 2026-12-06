import { useSearchParams } from "react-router-dom"

import type { ElementGroup } from "./Explorer"
import { kindInfo, KINDS } from "./kinds"
import { useElements } from "./queries"

/**
 * The model of a workspace and what is selected in it, shared by the module's three panes.
 * The selection lives in the address: `?element=<id>` selects one, `?new=<kind>` adds one.
 */
export function useModel(workspace: string) {
  const [search, setSearch] = useSearchParams()
  const people = useElements(workspace, "people")
  const systems = useElements(workspace, "software-systems")

  const groups: ElementGroup[] = KINDS.map((info) => {
    const query = info.collection === "people" ? people : systems
    return { info, elements: query.data ?? [], loading: query.isPending }
  })
  const selectedId = search.get("element")
  const selectedGroup = groups.find((group) =>
    group.elements.some((element) => element.id === selectedId)
  )
  return {
    groups,
    loading: groups.some((group) => group.loading),
    selectedId,
    selectedGroup,
    selected: selectedGroup?.elements.find((e) => e.id === selectedId),
    adding: kindInfo(search.get("new")),
    select: (id: string) => setSearch({ element: id }),
    add: (kind: string) => setSearch({ new: kind }),
    clear: () => setSearch({}),
  }
}
