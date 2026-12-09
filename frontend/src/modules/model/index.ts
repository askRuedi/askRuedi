import { BoxesIcon } from "lucide-react"

import type { RuediModule } from "@/shell/module"
import { ModelDetails, ModelList, ModelMain } from "./panes"
import { searchModel } from "./search"
import { technologySections } from "./TechnologyUsage"

/** The Model module: the people and software systems of a workspace. */
export const modelModule: RuediModule = {
  id: "model",
  label: "Model",
  icon: BoxesIcon,
  List: ModelList,
  Main: ModelMain,
  Details: ModelDetails,
  detailSections: technologySections,
  search: searchModel,
}
