import { BoxesIcon } from "lucide-react"

import { modulePath, type RuediModule } from "@/shell/module"
import { ELEMENT_SUBJECT } from "./kinds"
import { ModelDetails, ModelList, ModelMain } from "./panes"
import { searchModel } from "./search"
import { technologySections } from "./TechnologyUsage"
import { inventoryHref, scopeHref } from "./useModel"

/** The Model module: the people and software systems of a workspace. */
export const modelModule: RuediModule = {
  id: "model",
  label: "Model",
  icon: BoxesIcon,
  List: ModelList,
  Main: ModelMain,
  Details: ModelDetails,
  detailSections: technologySections,
  hrefOf: (workspace, subject, id) =>
    subject === ELEMENT_SUBJECT
      ? `${modulePath(workspace, "model")}${scopeHref(id)}`
      : subject === "relationship"
        ? `${modulePath(workspace, "model")}${inventoryHref("relationships", { relationship: id })}`
        : undefined,
  search: searchModel,
}
