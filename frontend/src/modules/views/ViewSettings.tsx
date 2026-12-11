import { CheckIcon } from "lucide-react"
import { useState } from "react"

import { api } from "@/api/client"
import type { Model, ViewDetail } from "@/api/types"
import { ConfirmDelete } from "@/app/ConfirmDelete"
import { Field, type FormProblem, problemOf } from "@/app/form"
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { labelOf } from "../model/kinds"
import { KIND_LABEL } from "./kinds"
import { useViewMutations } from "./queries"

const NO_PROBLEM: FormProblem<ViewDetail> = { fields: {} }
/** The fields of the dialog: what an error about any other field is shown as. */
const FIELDS = ["name", "description"]

/**
 * The settings of a view, in a dialog: its level and scope, which never change, and its
 * name and description, which Apply stores. Opening it changes nothing, and neither does
 * Cancel. Deleting the view is apart from the fields and asks again.
 */
export function ViewSettings({
  workspace,
  model,
  view,
  onClose,
  onDeleted,
}: {
  workspace: string
  model: Model
  view: ViewDetail
  onClose: () => void
  /** The view is gone: what showed it has to leave. */
  onDeleted: () => void
}) {
  // The record the dialog was filled from; its version goes back with Apply.
  const [base, setBase] = useState(view)
  const [name, setName] = useState(view.name)
  const [description, setDescription] = useState(view.description ?? "")
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [deleting, setDeleting] = useState(false)
  const { update, remove, reloaded } = useViewMutations(workspace)

  const changed = name !== base.name || description !== (base.description ?? "")

  const reload = async () => {
    const record =
      problem.stale?.current ?? (await api.views(workspace).get(base.id))
    setBase(record)
    setName(record.name)
    setDescription(record.description ?? "")
    setProblem(NO_PROBLEM)
    void reloaded(record)
  }

  const apply = () => {
    setProblem(NO_PROBLEM)
    update.mutate(
      {
        id: base.id,
        name,
        description: description || null,
        version: base.version,
      },
      {
        onSuccess: onClose,
        onError: (error) => setProblem(problemOf(error, FIELDS)),
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !deleting && onClose()}>
      <DialogContent className="max-h-[92svh] gap-4 overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">View settings</DialogTitle>
          <DialogDescription className="sr-only">
            The name and description of this view.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (changed) apply()
          }}
        >
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="font-medium">Kind</dt>
              <dd className="text-muted-foreground">{KIND_LABEL[base.kind]}</dd>
            </div>
            {base.scope ? (
              <div>
                <dt className="font-medium">Scope</dt>
                <dd className="text-muted-foreground">
                  {labelOf(model, base.scope)}
                </dd>
              </div>
            ) : null}
          </dl>
          <Field label="Name" error={problem.fields.name}>
            {(props) => (
              <Input
                {...props}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <Field label="Description" error={problem.fields.description}>
            {(props) => (
              <Textarea
                {...props}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </Field>
          {problem.stale ? (
            <Alert variant="destructive">
              <AlertDescription>
                This view was changed elsewhere since the dialog opened.
              </AlertDescription>
              <AlertAction>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => void reload()}
                >
                  Reload
                </Button>
              </AlertAction>
            </Alert>
          ) : problem.general ? (
            <Alert variant="destructive">
              <AlertDescription>{problem.general}</AlertDescription>
            </Alert>
          ) : null}
          <section
            aria-label="Danger zone"
            className="grid justify-items-start gap-2 border-t pt-4"
          >
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Danger zone
            </h3>
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                remove.reset()
                setDeleting(true)
              }}
            >
              Delete view…
            </Button>
            <p className="text-xs text-muted-foreground">
              Deletes this view, not its model elements.
            </p>
          </section>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!changed || update.isPending}>
              <CheckIcon data-icon="inline-start" />
              Apply
            </Button>
          </DialogFooter>
        </form>
        {deleting ? (
          <ConfirmDelete
            open
            title={`Delete view "${base.name}"?`}
            pending={remove.isPending}
            error={remove.error?.message}
            onClose={() => setDeleting(false)}
            onConfirm={() => remove.mutate({ view: base, leave: onDeleted })}
          >
            The model is not changed. This cannot be undone.
          </ConfirmDelete>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
