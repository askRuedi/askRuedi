import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRightIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"

import type { Workspace } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Page } from "./AppShell"
import { ConfirmDelete } from "./ConfirmDelete"
import { Copyable, mcpUrl, McpStatus } from "./mcp"
import { useDeleteWorkspace, useInfo, useWorkspaces } from "./queries"
import { CreateWorkspaceDialog, EditWorkspaceDialog } from "./WorkspaceDialog"

export function HomePage() {
  const workspaces = useWorkspaces()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Workspace | null>(null)
  const [deleting, setDeleting] = useState<Workspace | null>(null)
  const remove = useDeleteWorkspace()

  const items = workspaces.data?.items ?? []
  const total = workspaces.data?.total ?? 0

  return (
    <Page>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="workspaces-heading">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h1
              id="workspaces-heading"
              className="text-xl font-semibold tracking-tight"
            >
              Workspaces
            </h1>
            <Button onClick={() => setCreating(true)}>
              <PlusIcon />
              New workspace
            </Button>
          </div>

          {workspaces.isPending ? (
            <div className="grid gap-2">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : workspaces.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                The workspaces could not be loaded. {workspaces.error.message}
              </AlertDescription>
            </Alert>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed px-6 py-12 text-center">
              <p className="font-medium">No workspaces yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                A workspace holds one architecture model. Create the first one
                to start adding people and software systems.
              </p>
            </div>
          ) : (
            <ul className="divide-y rounded-xl border">
              {items.map((workspace) => (
                <li
                  key={workspace.key}
                  className="group relative flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <Link
                        to={`/w/${workspace.key}`}
                        className="truncate font-medium after:absolute after:inset-0"
                      >
                        {workspace.name}
                      </Link>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">
                        {workspace.key}
                      </span>
                    </div>
                    {workspace.description ? (
                      <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                        {workspace.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="relative z-10 flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${workspace.name}`}
                      onClick={() => setEditing(workspace)}
                    >
                      <PencilIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${workspace.name}`}
                      onClick={() => {
                        remove.reset()
                        setDeleting(workspace)
                      }}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {total > items.length ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Showing {items.length} of {total} workspaces.{" "}
              <Link
                to="/admin/workspaces"
                className="underline underline-offset-3"
              >
                See all in the admin
              </Link>
              .
            </p>
          ) : null}
        </section>

        <aside className="grid content-start gap-4">
          <McpCard />
          <Card size="sm">
            <CardHeader>
              <CardTitle>Admin</CardTitle>
              <CardDescription>
                Every workspace, person and software system as searchable,
                sortable lists.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                to="/admin"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Open the admin
                <ArrowRightIcon />
              </Link>
            </CardContent>
          </Card>
        </aside>
      </div>

      {creating ? (
        <CreateWorkspaceDialog
          onClose={() => setCreating(false)}
          onCreated={(workspace) => navigate(`/w/${workspace.key}`)}
        />
      ) : null}
      {editing ? (
        <EditWorkspaceDialog
          workspace={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ConfirmDelete
        open={deleting !== null}
        title={`Delete workspace "${deleting?.name ?? ""}"?`}
        pending={remove.isPending}
        error={remove.error?.message}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.key, { onSuccess: () => setDeleting(null) })
        }
      >
        This also deletes the workspace's model: all of its people and software
        systems. It cannot be undone.
      </ConfirmDelete>
    </Page>
  )
}

function McpCard() {
  const info = useInfo()
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          MCP server
          {info.data ? <McpStatus info={info.data} /> : null}
        </CardTitle>
        <CardDescription>
          {info.isError
            ? "The server's status could not be loaded."
            : info.data?.mcp.enabled
              ? "AI agents can read and change the models at this address."
              : "Switched off in this server's configuration."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {info.data?.mcp.enabled ? (
          <Copyable text={mcpUrl(info.data)} label="MCP address" />
        ) : null}
        <Link
          to={{ search: "?mcp" }}
          className="text-sm underline underline-offset-3"
        >
          How to connect a client
        </Link>
      </CardContent>
    </Card>
  )
}
