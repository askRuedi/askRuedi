import { createContext, useContext } from "react"

/**
 * What of the frame a module has folded away: its list on the left, or, in focus, the list
 * together with the top bar and the rail. It is the module's while it is shown: going to
 * another module unfolds everything.
 */
export type ShellLayout = {
  /** The module's list is shown. */
  list: boolean
  /** Only the main area is shown. */
  focus: boolean
  setList: (shown: boolean) => void
  setFocus: (on: boolean) => void
}

export const ShellLayoutContext = createContext<ShellLayout>({
  list: true,
  focus: false,
  setList: () => {},
  setFocus: () => {},
})

export function useShellLayout(): ShellLayout {
  return useContext(ShellLayoutContext)
}
