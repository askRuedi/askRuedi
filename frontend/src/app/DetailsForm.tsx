import { useState, type FormEvent, type ReactNode } from "react"

import { ConfirmDelete } from "@/app/ConfirmDelete"
import { GeneralError, StaleNotice, type FormProblem } from "@/app/form"
import { useUnsaved } from "@/app/unsaved"
import { Button } from "@/components/ui/button"

/**
 * The frame every form in the details pane shares: a heading, the problems of the last
 * save, the fields, Save with Delete or Cancel, and the question before a delete.
 */
export function DetailsForm({
  icon,
  title,
  what,
  problem,
  existing,
  canSave,
  unsaved = false,
  saved,
  onSubmit,
  onReload,
  onCancel,
  deletion,
  saveLabel = "Save",
  deleteLabel = "Delete",
  deleteBlocked,
  children,
  after,
}: {
  /** Shown before the title. */
  icon?: ReactNode
  /** For example "Container" or "New container". */
  title: string
  /** The thing in running text, for example "container". */
  what: string
  problem: FormProblem<unknown>
  /** The form edits something that exists; otherwise it creates. */
  existing: boolean
  canSave: boolean
  /** The form holds changes worth asking about before they are left behind. */
  unsaved?: boolean
  saved: boolean
  onSubmit: () => void
  onReload: () => void
  onCancel: () => void
  /** What the delete confirmation says and does. Only for something that exists. */
  deletion?: {
    title: string
    body: ReactNode
    pending: boolean
    error?: string
    onOpen: () => void
    onConfirm: () => void
  }
  /** Why the thing cannot be deleted now. Delete is then shown disabled, with this below the buttons. */
  deleteBlocked?: string
  /** The words on the buttons, where "Save" and "Delete" are not specific enough. */
  saveLabel?: string
  deleteLabel?: string
  /** The fields. */
  children: ReactNode
  /** Shown below the buttons: what else is known about the thing. */
  after?: ReactNode
}) {
  const [confirming, setConfirming] = useState(false)
  useUnsaved(unsaved)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <>
      <form onSubmit={submit} noValidate className="flex h-full flex-col">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          {icon}
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {title}
          </h2>
        </div>
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
          {problem.stale ? (
            <StaleNotice what={what} onReload={onReload} />
          ) : null}
          <GeneralError message={problem.general} />
          {children}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button type="submit" disabled={!canSave || Boolean(problem.stale)}>
              {saveLabel}
            </Button>
            {existing && deletion ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  deletion.onOpen()
                  setConfirming(true)
                }}
              >
                {deleteLabel}
              </Button>
            ) : existing && deleteBlocked ? (
              <Button type="button" variant="destructive" disabled>
                {deleteLabel}
              </Button>
            ) : existing ? null : (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
            {saved ? (
              <span role="status" className="text-sm text-muted-foreground">
                Saved
              </span>
            ) : null}
          </div>
          {existing && deleteBlocked ? (
            <p className="text-sm text-muted-foreground">{deleteBlocked}</p>
          ) : null}
          {after}
        </div>
      </form>
      {existing && deletion ? (
        <ConfirmDelete
          open={confirming}
          title={deletion.title}
          pending={deletion.pending}
          error={deletion.error}
          onClose={() => setConfirming(false)}
          onConfirm={deletion.onConfirm}
        >
          {deletion.body}
        </ConfirmDelete>
      ) : null}
    </>
  )
}
