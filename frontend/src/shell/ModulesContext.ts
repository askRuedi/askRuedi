import { createContext, useContext } from "react"

import type { RuediModule } from "./module"

/** The modules of this installation. `App` provides the list from `modules.ts`. */
export const ModulesContext = createContext<RuediModule[]>([])

export function useModules(): RuediModule[] {
  return useContext(ModulesContext)
}
