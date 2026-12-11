import { NavLink, useLocation } from "react-router-dom"

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { modulePath, type RuediModule } from "./module"

/** The strip on the far left: one entry per module. Picking one swaps the three panes. */
export function Rail({
  workspace,
  modules,
}: {
  workspace: string
  modules: RuediModule[]
}) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Modules" className="w-20 shrink-0 border-r bg-sidebar p-1">
      <SidebarMenu>
        {modules.map((module) => (
          <SidebarMenuItem key={module.id}>
            {/* An entry of the rail stands upright: its icon above its name. */}
            <SidebarMenuButton
              isActive={
                decodeURI(pathname) ===
                decodeURI(modulePath(workspace, module.id))
              }
              render={<NavLink to={modulePath(workspace, module.id)} />}
              className="h-auto flex-col gap-1 text-[0.6875rem]"
            >
              <module.icon />
              {module.label}
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </nav>
  )
}
