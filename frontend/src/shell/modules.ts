import { modelModule } from "@/modules/model"
import { technologyModule } from "@/modules/technology"
import { viewsModule } from "@/modules/views"
import type { RuediModule } from "./module"

/** Every module, in the order of the rail. A new module is added here and nowhere else. */
export const MODULES: RuediModule[] = [
  modelModule,
  viewsModule,
  technologyModule,
]
