import { lazy, Suspense } from "react"
import { Link, Navigate, Route, Routes } from "react-router-dom"

import { Page } from "@/app/AppShell"
import { HomePage } from "@/app/HomePage"
import { SettingsPage } from "@/app/SettingsPage"
import { ModulesContext } from "@/shell/ModulesContext"
import { MODULES } from "@/shell/modules"
import { WorkspaceIndex, WorkspaceShell } from "@/shell/WorkspaceShell"

// The admin brings react-admin's core with it, so it is fetched only when someone goes there.
const AdminApp = lazy(() => import("@/admin/AdminApp"))

export function App() {
  return (
    <ModulesContext value={MODULES}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/w/:workspace" element={<WorkspaceIndex />} />
        <Route path="/w/:workspace/:module" element={<WorkspaceShell />} />
        <Route
          path="/settings"
          element={<SettingsPage section="appearance" />}
        />
        <Route
          path="/settings/storage"
          element={<SettingsPage section="storage" />}
        />
        {/* The MCP settings are a dialog now; old links still open it. */}
        <Route
          path="/settings/mcp"
          element={<Navigate to={{ pathname: "/", search: "?mcp" }} replace />}
        />
        <Route
          path="/admin/*"
          element={
            <Suspense
              fallback={
                <p className="p-6 text-sm text-muted-foreground">
                  Loading the admin…
                </p>
              }
            >
              <AdminApp />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <Page>
              <h1 className="text-xl font-semibold tracking-tight">
                Page not found
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                There is nothing at this address.{" "}
                <Link to="/" className="underline underline-offset-3">
                  Go to the workspaces
                </Link>
                .
              </p>
            </Page>
          }
        />
      </Routes>
    </ModulesContext>
  )
}

export default App
