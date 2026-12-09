import { NavLink } from "react-router-dom"

import { cn } from "@/lib/utils"
import { modulePath, type RuediModule } from "./module"

/** The strip on the far left: one entry per module. Picking one swaps the three panes. */
export function Rail({
  workspace,
  modules,
}: {
  workspace: string
  modules: RuediModule[]
}) {
  return (
    <nav
      aria-label="Modules"
      className="flex w-20 shrink-0 flex-col items-center gap-1 border-r bg-muted/30 py-2"
    >
      {modules.map((module) => (
        <NavLink
          key={module.id}
          to={modulePath(workspace, module.id)}
          className={({ isActive }) =>
            cn(
              "flex w-[4.5rem] flex-col items-center gap-1 rounded-md py-2 text-[0.6875rem] font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
              isActive && "bg-muted text-foreground"
            )
          }
        >
          <module.icon className="size-5" />
          {module.label}
        </NavLink>
      ))}
    </nav>
  )
}
