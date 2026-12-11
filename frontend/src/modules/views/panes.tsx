import { useState } from "react"

import type { View } from "@/api/types"
import { ConfirmDelete } from "@/app/ConfirmDelete"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspace } from "@/app/queries"
import { useShellLayout } from "@/shell/layout"
import type { PaneProps } from "@/shell/module"
import { useModelData } from "../model/queries"
import { copyText } from "../model/reference"
import { Canvas } from "./Canvas"
import { CreateView } from "./CreateView"
import { Library } from "./Library"
import { useFollowModel, useViewMutations } from "./queries"
import { useViews } from "./useViews"
import { referenceOfView, ViewList } from "./ViewList"

/** The left pane: the workspace's views, with a filter. */
export function ViewsList({ workspace }: PaneProps) {
  const { views, loading, selection, clear, startNew } = useViews(workspace)
  const shell = useShellLayout()
  const [filter, setFilter] = useState("")
  const [deleting, setDeleting] = useState<View | null>(null)
  const { remove } = useViewMutations(workspace)

  return (
    <>
      {views ? (
        <ViewList
          views={views}
          selectedId={selection.type === "view" ? selection.viewId : null}
          filter={filter}
          onFilter={setFilter}
          onNew={() => startNew(NEW_KIND)}
          onCollapse={() => shell.setList(false)}
          onCopy={(view) =>
            copyText(navigator.clipboard, referenceOfView(view, workspace))
          }
          onDelete={(view) => {
            remove.reset()
            setDeleting(view)
          }}
        />
      ) : loading ? (
        <Skeleton className="m-4 h-40" />
      ) : (
        <p className="p-4 text-sm text-muted-foreground">
          The views could not be loaded.
        </p>
      )}
      {deleting ? (
        <ConfirmDelete
          open
          title={`Delete view "${deleting.name}"?`}
          pending={remove.isPending}
          error={remove.error?.message}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            // Decided before the delete: the open view may be the one that goes.
            const closes =
              selection.type === "view" && selection.viewId === deleting.id
            remove.mutate(
              { view: deleting, leave: closes ? clear : undefined },
              { onSuccess: () => setDeleting(null) }
            )
          }}
        >
          The model is not changed. This cannot be undone.
        </ConfirmDelete>
      ) : null}
    </>
  )
}

/** The kind a new view starts as when nothing says which: the one most diagrams are. */
const NEW_KIND = "container"

/**
 * The main area: the open view in its editor, or the library of the workspace's views. The
 * dialog of a new view lies over either.
 */
export function ViewsMain({ workspace }: PaneProps) {
  const {
    views,
    view,
    missing,
    loading,
    selection,
    creating,
    select,
    open,
    clear,
    startNew,
    cancelNew,
  } = useViews(workspace)
  const modelQuery = useModelData(workspace)
  const model = modelQuery.data
  const workspaceName = useWorkspace(workspace).data?.name ?? workspace
  useFollowModel(workspace)

  let main
  if (selection.type === "view") {
    if (missing) main = <Message>{MISSING}</Message>
    else if (view && model) {
      main = (
        <Canvas
          key={view.id}
          workspace={workspace}
          workspaceName={workspaceName}
          view={view}
          model={model}
          on={selection.on}
          select={select}
          onDeleted={clear}
        />
      )
    } else {
      main =
        loading || modelQuery.isPending ? (
          <Skeleton className="m-4 h-64" />
        ) : (
          <Message>The view could not be loaded.</Message>
        )
    }
  } else if (views) {
    main = (
      <Library
        workspace={workspace}
        workspaceName={workspaceName}
        views={views}
        model={model}
        onNew={() => startNew(NEW_KIND)}
      />
    )
  } else {
    main = loading ? (
      <Skeleton className="m-4 h-64" />
    ) : (
      <Message>The views could not be loaded.</Message>
    )
  }

  return (
    <>
      {main}
      {creating && model ? (
        <CreateView
          key={`${creating.kind}:${creating.scope ?? ""}`}
          workspace={workspace}
          model={model}
          defaults={creating}
          onCreated={(created) => open(created.id)}
          onCancel={cancelNew}
        />
      ) : null}
    </>
  )
}

const MISSING = "This view is not in the workspace. It may have been deleted."

function Message({ children }: { children: string }) {
  return <p className="p-4 text-sm text-muted-foreground">{children}</p>
}

/** Views has no pane on the right: what is selected on a view is inspected on its canvas. */
export function ViewsDetails() {
  return null
}
