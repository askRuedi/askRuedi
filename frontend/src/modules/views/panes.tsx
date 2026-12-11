import { useState } from "react"

import type { View } from "@/api/types"
import { ConfirmDelete } from "@/app/ConfirmDelete"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { PaneProps } from "@/shell/module"
import { useModelData } from "../model/queries"
import { copyText } from "../model/reference"
import { Canvas } from "./Canvas"
import { VIEW_KINDS } from "./kinds"
import { useFollowModel, useViewMutations } from "./queries"
import { useViews } from "./useViews"
import { ViewDetails } from "./ViewDetails"
import { ViewForm } from "./ViewForm"
import { referenceOfView, ViewList } from "./ViewList"

/** The left pane: the workspace's views, with a filter. */
export function ViewsList({ workspace }: PaneProps) {
  const { views, loading, selection, clear } = useViews(workspace)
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

/** The middle pane: the open view on its canvas, or the kinds to create. */
export function ViewsMain({ workspace }: PaneProps) {
  const { view, missing, loading, selection, select, startNew } =
    useViews(workspace)
  const modelQuery = useModelData(workspace)
  const model = modelQuery.data
  useFollowModel(workspace)

  if (selection.type === "view") {
    if (missing) return <Message>{MISSING}</Message>
    if (view && model) {
      return (
        <Canvas
          key={view.id}
          workspace={workspace}
          view={view}
          model={model}
          on={selection.on}
          select={select}
        />
      )
    }
    return loading || modelQuery.isPending ? (
      <Skeleton className="m-4 h-64" />
    ) : (
      <Message>The view could not be loaded.</Message>
    )
  }
  return (
    <div className="grid content-start gap-4 p-6">
      <h1 className="text-lg font-semibold tracking-tight">Views</h1>
      <div className="flex flex-wrap gap-2">
        {VIEW_KINDS.map((k) => (
          <Button
            key={k.kind}
            variant="outline"
            onClick={() => startNew(k.kind)}
          >
            {k.menu}
          </Button>
        ))}
      </div>
    </div>
  )
}

const MISSING = "This view is not in the workspace. It may have been deleted."

function Message({ children }: { children: string }) {
  return <p className="p-4 text-sm text-muted-foreground">{children}</p>
}

/** The right pane: the new-view form, the open view's form, or what to do. */
export function ViewsDetails({ workspace }: PaneProps) {
  const { view, missing, loading, selection, open, select, clear } =
    useViews(workspace)
  const modelQuery = useModelData(workspace)
  const model = modelQuery.data

  if (selection.type === "new" && model) {
    const { kind, scope } = selection
    return (
      <ViewForm
        key={`new:${kind}:${scope ?? ""}`}
        workspace={workspace}
        model={model}
        defaults={{ kind, scope }}
        onCreated={(created) => open(created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  if (selection.type === "view" && view && model) {
    if (selection.on.type !== "nothing") {
      return (
        <ViewDetails
          workspace={workspace}
          view={view}
          model={model}
          on={selection.on}
          select={select}
        />
      )
    }
    return (
      <ViewForm
        key={view.id}
        workspace={workspace}
        model={model}
        view={view}
        onCreated={(created) => open(created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  const waiting = loading || modelQuery.isPending
  const failed = selection.type === "view" && !missing && !waiting
  if (waiting) return <Skeleton className="m-4 h-40" />
  return (
    <p className="p-4 text-sm text-muted-foreground">
      {failed
        ? "The view could not be loaded."
        : "Open a view, or create one with the + button on the left."}
    </p>
  )
}
