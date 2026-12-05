import { lazy, Suspense } from "react"
import { Link, Route, Routes } from "react-router-dom"

import { Page } from "@/app/AppShell"
import { HomePage } from "@/app/HomePage"
import { McpSettingsPage } from "@/app/McpSettingsPage"
import { WorkspacePage } from "@/app/workspace/WorkspacePage"

// The admin brings react-admin's core with it, so it is fetched only when someone goes there.
const AdminApp = lazy(() => import("@/admin/AdminApp"))

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/w/:workspace" element={<WorkspacePage />} />
      <Route path="/settings/mcp" element={<McpSettingsPage />} />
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
  )
}

export default App
