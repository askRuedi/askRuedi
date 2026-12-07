import { WaypointsIcon } from "lucide-react"

import type { RuediModule } from "@/shell/module"
import { ViewsDetails, ViewsList, ViewsMain } from "./panes"

/** The Views module: saved C4 diagrams of a workspace's model. */
export const viewsModule: RuediModule = {
  id: "views",
  label: "Views",
  icon: WaypointsIcon,
  List: ViewsList,
  Main: ViewsMain,
  Details: ViewsDetails,
}
