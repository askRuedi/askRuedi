import { Link, Navigate, Route, Routes } from "react-router-dom"

import { Page } from "@/app/AppShell"
import { HomePage } from "@/app/HomePage"
import { ModulesContext } from "@/shell/ModulesContext"
import { MODULES } from "@/shell/modules"
import { WorkspaceIndex, WorkspaceShell } from "@/shell/WorkspaceShell"

export function App() {
  return (
    <ModulesContext value={MODULES}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/w/:workspace" element={<WorkspaceIndex />} />
        <Route path="/w/:workspace/:module" element={<WorkspaceShell />} />
        {/* Settings are a dialog; a link to the old page opens it. */}
        <Route
          path="/settings"
          element={
            <Navigate to={{ pathname: "/", search: "?settings" }} replace />
          }
        />
        {/* The MCP settings are a dialog now; old links still open it. */}
        <Route
          path="/settings/mcp"
          element={<Navigate to={{ pathname: "/", search: "?mcp" }} replace />}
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
