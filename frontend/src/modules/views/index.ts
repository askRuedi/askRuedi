import { WaypointsIcon } from "lucide-react"

import type { RuediModule } from "@/shell/module"
import { viewsDeletionNote } from "./DeletionNote"
import { findingSections } from "./FindingView"
import { ViewsDetails, ViewsList, ViewsMain } from "./panes"
import { scopeSections } from "./ScopeViews"
import { searchViews } from "./search"
import { viewsSection } from "./ViewsSection"

/** The Views module: saved C4 diagrams of a workspace's model. */
export const viewsModule: RuediModule = {
  id: "views",
  label: "Views",
  icon: WaypointsIcon,
  List: ViewsList,
  Main: ViewsMain,
  Details: ViewsDetails,
  // The canvas keeps the whole width: what is selected is inspected in a panel on it.
  hasDetails: () => false,
  detailSections: [viewsSection, ...scopeSections, ...findingSections],
  deletionNotes: [viewsDeletionNote],
  search: searchViews,
}
