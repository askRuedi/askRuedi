import type { ReactNode } from "react"
import { Link, NavLink } from "react-router-dom"

import { cn } from "@/lib/utils"
import { useInfo } from "./queries"

/** The bar across the top of every screen outside the admin. */
export function TopBar({ children }: { children?: ReactNode }) {
  const info = useInfo()
  return (
    <header className="flex h-12 shrink-0 items-center gap-4 border-b bg-background px-4">
      <Link to="/" className="text-base font-semibold tracking-tight">
        ruedi
      </Link>
      {children}
      <nav className="ml-auto flex items-center gap-1 text-sm">
        <BarLink to="/settings/mcp">
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-full",
              info.data?.mcp.enabled
                ? "bg-emerald-500"
                : "bg-muted-foreground/40"
            )}
          />
          MCP
        </BarLink>
        <BarLink to="/admin">Admin</BarLink>
      </nav>
    </header>
  )
}

function BarLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex h-8 items-center gap-2 rounded-md px-2.5 font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
          isActive && "text-foreground"
        )
      }
    >
      {children}
    </NavLink>
  )
}

/** A screen with the top bar and one scrolling column of content. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        {children}
      </main>
    </div>
  )
}
