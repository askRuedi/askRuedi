import { createContext, useContext } from "react"

import type { RuediModule } from "./module"

/** The modules of this installation. `App` provides the list from `modules.ts`. */
export const ModulesContext = createContext<RuediModule[]>([])

export function useModules(): RuediModule[] {
  return useContext(ModulesContext)
}

/** Where a thing of some module is shown: the answer of the module that owns it, if any does. */
export function useHrefOf(workspace: string) {
  const modules = useModules()
  return (subject: string, id: string): string | undefined => {
    for (const module of modules) {
      const href = module.hrefOf?.(workspace, subject, id)
      if (href) return href
    }
    return undefined
  }
}
