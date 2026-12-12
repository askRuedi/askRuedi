import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { Logo } from "@/components/Logo"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { McpDialog, useMcpDialog } from "./McpDialog"
import { ProfileMenu } from "./ProfileMenu"
import { SettingsDialog } from "./SettingsDialog"
import { useInfo } from "./queries"

/** The bar across the top of every screen. */
export function TopBar({ children }: { children?: ReactNode }) {
  const info = useInfo()
  const [mcpOpen, setMcpOpen] = useMcpDialog()
  return (
    <header className="flex h-12 shrink-0 items-center gap-4 border-b bg-background px-4">
      <Link to="/">
        <Logo className="h-6 w-auto" />
      </Link>
      {children}
      <nav className="ml-auto flex items-center gap-1 text-sm">
        <Button
          variant="ghost"
          size="sm"
          aria-haspopup="dialog"
          onClick={() => setMcpOpen(true)}
          className={cn("text-muted-foreground", mcpOpen && "text-foreground")}
        >
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-full",
              info.data?.mcp.enabled ? "bg-primary" : "bg-muted-foreground/40"
            )}
          />
          MCP
        </Button>
        <ProfileMenu />
      </nav>
      <McpDialog />
      <SettingsDialog />
    </header>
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
