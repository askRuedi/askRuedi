import { Suspense, useEffect, useState, type ErrorInfo } from "react"
import { useQueryClient } from "@tanstack/react-query"
import {
  useGetList,
  useResourceDefinitions,
  type CoreLayoutProps,
} from "ra-core"
import { ErrorBoundary } from "react-error-boundary"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeftIcon } from "lucide-react"

import { ResourceMenuItem } from "@/components/admin/app-sidebar"
import { ErrorPage } from "@/components/admin/error"
import { Loading } from "@/components/admin/loading"
import { Notification } from "@/components/admin/notification"
import { RefreshButton } from "@/components/admin/refresh-button"
import { ThemeModeToggle } from "@/components/admin/theme-mode-toggle"
import { Logo } from "@/components/Logo"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import {
  ELEMENT_RESOURCES,
  WORKSPACES,
  type WorkspaceRecord,
} from "./dataProvider"
import { selectedWorkspace, useSelectedWorkspace } from "./workspaceStore"

/**
 * The kit's layout, with ruedi's sidebar and the workspace selector in the header.
 * The selector decides which workspace the People and Software Systems lists show.
 */
export function AdminLayout({ children }: CoreLayoutProps) {
  const [errorInfo, setErrorInfo] = useState<ErrorInfo | undefined>(undefined)
  const queryClient = useQueryClient()
  const selected = useSelectedWorkspace()
  // The selector offers the first 200 workspaces by name.
  const workspaces = useGetList<WorkspaceRecord>(WORKSPACES, {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "name", order: "ASC" },
  })

  // Fall back to the first workspace when none is chosen or the chosen one is gone.
  const valid = workspaces.data?.some((w) => w.id === selected)
    ? selected
    : (workspaces.data?.[0]?.id ?? null)
  const settled = !workspaces.isPending && valid === selected
  useEffect(() => {
    if (!workspaces.isPending) selectedWorkspace.set(valid)
  }, [workspaces.isPending, valid])

  // Whatever was loaded for the previous workspace must not show under the new one.
  useEffect(
    () =>
      selectedWorkspace.subscribe(() =>
        ELEMENT_RESOURCES.forEach((resource) =>
          queryClient.removeQueries({ queryKey: [resource] })
        )
      ),
    [queryClient]
  )

  return (
    <SidebarProvider>
      <AdminSidebar />
      <main
        className={cn(
          "ml-auto w-full max-w-full",
          "peer-data-[state=collapsed]:w-[calc(100%-var(--sidebar-width-icon)-1rem)]",
          "peer-data-[state=expanded]:w-[calc(100%-var(--sidebar-width))]",
          "sm:transition-[width] sm:duration-200 sm:ease-linear",
          "flex h-svh flex-col"
        )}
      >
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 md:h-12">
          <SidebarTrigger className="scale-125 sm:scale-100" />
          <div className="flex flex-1 items-center" id="breadcrumb" />
          <WorkspaceSelector
            workspaces={workspaces.data ?? []}
            selected={valid}
          />
          <ThemeModeToggle />
          <RefreshButton />
        </header>
        <ErrorBoundary
          onError={(_, info) => setErrorInfo(info)}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <ErrorPage
              error={error}
              errorInfo={errorInfo}
              resetErrorBoundary={resetErrorBoundary}
            />
          )}
        >
          <Suspense fallback={<Loading />}>
            {/* Keyed by workspace so a list or form never outlives the workspace it was loaded for. */}
            <div key={valid ?? ""} className="flex flex-1 flex-col px-4">
              {settled ? children : <Loading />}
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Notification />
    </SidebarProvider>
  )
}

function WorkspaceSelector({
  workspaces,
  selected,
}: {
  workspaces: WorkspaceRecord[]
  selected: string | null
}) {
  const location = useLocation()
  const navigate = useNavigate()

  const choose = (key: string | null) => {
    if (!key || key === selected) return
    selectedWorkspace.set(key)
    // A person or system being edited belongs to the workspace just left: go back to its list.
    const open = ELEMENT_RESOURCES.find((r) =>
      location.pathname.startsWith(`/admin/${r}/`)
    )
    if (open) void navigate(`/admin/${open}`)
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <span id="admin-workspace-label" className="text-muted-foreground">
        Workspace
      </span>
      {workspaces.length === 0 ? (
        <span className="text-muted-foreground italic">none yet</span>
      ) : (
        <Select
          value={selected}
          onValueChange={choose}
          items={workspaces.map((w) => ({ value: w.id, label: w.name }))}
        >
          <SelectTrigger
            size="sm"
            aria-labelledby="admin-workspace-label"
            className="max-w-56"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {workspaces.map((workspace) => (
              <SelectItem key={workspace.id} value={workspace.id}>
                {workspace.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}

function AdminSidebar() {
  const resources = useResourceDefinitions()
  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/admin" />}>
              <Logo className="h-8! w-auto!" />
              <span className="font-medium text-muted-foreground">admin</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {Object.keys(resources)
                .filter((name) => resources[name].hasList)
                .map((name) => (
                  <ResourceMenuItem key={name} name={name} />
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link to="/" />}>
              <ArrowLeftIcon />
              Back to askRuedi
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
