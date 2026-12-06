import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { isApiError } from "@/api/client"
import type { Workspace } from "@/api/types"
import { buttonVariants } from "@/components/ui/button"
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
import { Page, TopBar } from "../AppShell"
import { useElements, useWorkspace, useWorkspaces } from "../queries"
import { Explorer, type ElementGroup } from "./Explorer"
import { Inspector } from "./Inspector"
import { kindInfo, KINDS } from "./kinds"
import { Overview } from "./Overview"

/** One workspace in three panes. `?element=<id>` selects an element; `?new=<kind>` adds one. */
export function WorkspacePage() {
  const { workspace: key = "" } = useParams()
  const [search, setSearch] = useSearchParams()
  const workspace = useWorkspace(key)
  const people = useElements(key, "people")
  const systems = useElements(key, "software-systems")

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

  const groups: ElementGroup[] = KINDS.map((info) => {
    const query = info.collection === "people" ? people : systems
    return { info, elements: query.data ?? [], loading: query.isPending }
  })
  const selectedId = search.get("element")
  const adding = kindInfo(search.get("new"))
  const selectedGroup = groups.find((g) =>
    g.elements.some((e) => e.id === selectedId)
  )
  const selected = selectedGroup?.elements.find((e) => e.id === selectedId)
  const loading = groups.some((g) => g.loading)

  return (
    <div className="flex h-svh flex-col">
      <TopBar>
        <WorkspaceSwitcher current={workspace.data} currentKey={key} />
      </TopBar>
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel id="explorer" defaultSize="20%" minSize={200}>
          <Explorer
            groups={groups}
            selectedId={selectedId}
            onAdd={(info) => setSearch({ new: info.kind })}
          />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="overview" minSize={280}>
          <Overview groups={groups} selectedId={selectedId} />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="inspector" defaultSize="26%" minSize={260}>
          <aside aria-label="Inspector" className="h-full">
            {adding ? (
              <Inspector
                key={`new:${adding.kind}`}
                workspace={key}
                info={adding}
                onCreated={(element) => setSearch({ element: element.id })}
                onDeleted={() => setSearch({})}
                onCancel={() => setSearch({})}
              />
            ) : selected && selectedGroup ? (
              <Inspector
                key={selected.id}
                workspace={key}
                info={selectedGroup.info}
                element={selected}
                onCreated={(element) => setSearch({ element: element.id })}
                onDeleted={() => setSearch({})}
                onCancel={() => setSearch({})}
              />
            ) : (
              <p className="p-4 text-sm text-muted-foreground">
                {selectedId
                  ? loading
                    ? "Loading…"
                    : "This element is not in the workspace. It may have been deleted."
                  : "Select an element to see and edit it, or add one with the + buttons on the left."}
              </p>
            )}
          </aside>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

function WorkspaceSwitcher({
  current,
  currentKey,
}: {
  current: Workspace | undefined
  currentKey: string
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
            onClick={() => navigate(`/w/${workspace.key}`)}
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
