import { LayersIcon } from "lucide-react"

import { api } from "@/api/client"
import type { RuediModule } from "@/shell/module"
import {
  CATEGORIES,
  labelIn,
  LIFECYCLES,
  pageOf,
  TECHNOLOGIES,
  technologyHref,
} from "./catalogue"
import { TechnologyDetails, TechnologyList, TechnologyMain } from "./panes"

/** The Technologies module: the catalogue that elements and relationships take their technologies from. */
export const technologyModule: RuediModule = {
  id: TECHNOLOGIES,
  label: "Technologies",
  icon: LayersIcon,
  List: TechnologyList,
  Main: TechnologyMain,
  Details: TechnologyDetails,
  // Without a technology picked or started there is nothing to inspect: the catalogue takes the room.
  // The radar keeps the whole width: what is picked there opens in a sheet over it.
  hasDetails: (search) =>
    (search.has("technology") || search.has("new")) &&
    pageOf(search) === "catalogue",
  /** Technologies whose name or alias contains the query. */
  search: async (workspace, query) =>
    (await api.technologies(workspace).list({ q: query, size: 10 })).items.map(
      (t) => ({
        id: t.id,
        label: t.name,
        hint: [
          "Technology",
          labelIn(CATEGORIES, t.category),
          labelIn(LIFECYCLES, t.lifecycle),
        ]
          .filter(Boolean)
          .join(" · "),
        to: technologyHref(workspace, t.id),
      })
    ),
}
