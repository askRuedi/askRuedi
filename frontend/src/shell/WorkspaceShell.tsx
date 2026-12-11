import { useEffect, useMemo, useState, type ReactNode } from "react"
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { isApiError } from "@/api/client"
import type { Workspace } from "@/api/types"
import { Page, TopBar } from "@/app/AppShell"
import { tintDocument } from "@/app/colours"
import { useWorkspace, useWorkspaces } from "@/app/queries"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-mobile"
import { SidebarProvider } from "@/components/ui/sidebar"
import { ShellLayoutContext } from "./layout"
import { modulePath } from "./module"
import { useModules } from "./ModulesContext"
import { Rail } from "./Rail"
import { Search } from "./Search"

/**
 * The frame of a workspace, at /w/<workspace>/<module>. It never changes: a top bar, the
 * rail of modules and three panes. The module named in the address fills the panes.
 */
export function WorkspaceShell() {
  const { workspace: key = "", module: moduleId = "" } = useParams()
  const modules = useModules()
  const workspace = useWorkspace(key)
  const active = modules.find((module) => module.id === moduleId)
  // The workspace's colour is the base of every element drawn while it is open.
  const colour = workspace.data?.colour
  useEffect(() => tintDocument(colour), [colour])
  const narrow = useIsMobile()
  // Each change of address closes the drawers of a narrow screen: what was picked is shown.
  const { key: visit, search } = useLocation()
  const details = active?.hasDetails?.(new URLSearchParams(search)) ?? true
  // What the module has folded away; another module starts with everything shown.
  const [folded, setFolded] = useState({ module: "", list: true, focus: false })
  const { list, focus } =
    folded.module === moduleId ? folded : { list: true, focus: false }
  const layout = useMemo(
    () => ({
      list,
      focus,
      setList: (shown: boolean) =>
        setFolded({ module: moduleId, list: shown, focus }),
      setFocus: (on: boolean) =>
        setFolded({ module: moduleId, list, focus: on }),
    }),
    [moduleId, list, focus]
  )

  if (workspace.isError) {
    const missing =
      isApiError(workspace.error) && workspace.error.code === "not_found"
    return (
      <Page>
        <h1 className="text-xl font-semibold tracking-tight">
          {missing ? "No such workspace" : "The workspace could not be loaded"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {missing ? (
            <>
              There is no workspace with the key{" "}
              <span className="font-mono">{key}</span>. It may have been
              deleted.
            </>
          ) : (
            workspace.error.message
          )}
        </p>
        <Link
          to="/"
          className={buttonVariants({ variant: "outline", className: "mt-4" })}
        >
          All workspaces
        </Link>
      </Page>
    )
  }

  if (!active) {
    return (
      <Page>
        <h1 className="text-xl font-semibold tracking-tight">No such area</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This workspace has no area called{" "}
          <span className="font-mono">{moduleId}</span>.
        </p>
        <div className="mt-4 flex gap-2">
          {modules.map((module) => (
            <Link
              key={module.id}
              to={modulePath(key, module.id)}
              className={buttonVariants({ variant: "outline" })}
            >
              {module.label}
            </Link>
          ))}
        </div>
      </Page>
    )
  }

  return (
    // The provider is what the library's sidebar menus ask for; nothing here folds away.
    <SidebarProvider className="h-svh flex-col">
      <ShellLayoutContext value={layout}>
        {focus ? null : (
          <TopBar>
            <WorkspaceSwitcher
              current={workspace.data}
              currentKey={key}
              moduleId={active.id}
            />
            <Search workspace={key} />
          </TopBar>
        )}
        <div className="flex min-h-0 flex-1">
          {focus ? null : <Rail workspace={key} modules={modules} />}
          {narrow ? (
            // Three panes do not fit a narrow screen: the middle one stays, the others are drawers.
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div
                className={cn(
                  "flex shrink-0 justify-between border-b p-1",
                  focus && "hidden"
                )}
              >
                <Drawer key={`list:${visit}`} side="left" title="Explorer">
                  <active.List key={active.id} workspace={key} />
                </Drawer>
                {details ? (
                  <Drawer key={`details:${visit}`} side="right" title="Details">
                    <active.Details key={active.id} workspace={key} />
                  </Drawer>
                ) : null}
              </div>
              <main aria-label={active.label} className="min-h-0 flex-1">
                <active.Main key={active.id} workspace={key} />
              </main>
            </div>
          ) : (
            <ResizablePanelGroup
              orientation="horizontal"
              className="min-h-0 flex-1"
            >
              {list && !focus ? (
                <>
                  <ResizablePanel id="list" defaultSize="20%" minSize={200}>
                    <active.List key={active.id} workspace={key} />
                  </ResizablePanel>
                  <ResizableHandle />
                </>
              ) : null}
              <ResizablePanel id="main" minSize={280}>
                <main aria-label={active.label} className="h-full">
                  <active.Main key={active.id} workspace={key} />
                </main>
              </ResizablePanel>
              {details ? (
                <>
                  <ResizableHandle />
                  <ResizablePanel id="details" defaultSize="26%" minSize={260}>
                    <aside aria-label="Details" className="h-full">
                      <active.Details key={active.id} workspace={key} />
                    </aside>
                  </ResizablePanel>
                </>
              ) : null}
            </ResizablePanelGroup>
          )}
        </div>
      </ShellLayoutContext>
    </SidebarProvider>
  )
}

/** A side pane of a narrow screen: a button that slides the pane in over the main area. */
function Drawer({
  side,
  title,
  children,
}: {
  side: "left" | "right"
  title: string
  children: ReactNode
}) {
  return (
    <Sheet>
      <SheetTrigger
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {title}
      </SheetTrigger>
      <SheetContent side={side} className="gap-0">
        <SheetHeader className="border-b">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">
            {title} of this area
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1">{children}</div>
      </SheetContent>
    </Sheet>
  )
}

/** /w/<workspace> has no module in it; it leads to the first one, keeping any selection. */
export function WorkspaceIndex() {
  const { workspace: key = "" } = useParams()
  const { search } = useLocation()
  const modules = useModules()
  return <Navigate to={`${modulePath(key, modules[0].id)}${search}`} replace />
}

function WorkspaceSwitcher({
  current,
  currentKey,
  moduleId,
}: {
  current: Workspace | undefined
  currentKey: string
  moduleId: string
}) {
  const workspaces = useWorkspaces()
  const navigate = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({
          variant: "ghost",
          size: "sm",
          className: "max-w-64",
        })}
      >
        <span className="truncate">{current?.name ?? currentKey}</span>
        <ChevronDownIcon className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        {(workspaces.data?.items ?? []).map((workspace) => (
          <DropdownMenuItem
            key={workspace.key}
            // Stay in the same module when moving to another workspace.
            onClick={() => navigate(modulePath(workspace.key, moduleId))}
          >
            <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
            {workspace.key === currentKey ? <CheckIcon /> : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/")}>
          All workspaces
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
