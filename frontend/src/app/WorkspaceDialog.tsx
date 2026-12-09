import { useState, type FormEvent } from "react"

import { api, isApiError } from "@/api/client"
import type { BaseColour, Workspace } from "@/api/types"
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
import { ColourPicker } from "./colours"
import {
  Field,
  GeneralError,
  problemOf,
  StaleNotice,
  type FormProblem,
} from "./form"
import { useCreateWorkspace, useUpdateWorkspace } from "./queries"

/** The key the server would derive from a name, so the form can show it before saving. */
export function keyFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    // The line above leaves no two dashes in a row, so one at each end is all there is.
    .replace(/^-|-$/g, "")
    .slice(0, 64)
    .replace(/-$/, "")
}

const NO_PROBLEM: FormProblem<Workspace> = { fields: {} }

export function CreateWorkspaceDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (workspace: Workspace) => void
}) {
  const [name, setName] = useState("")
  // null: the key follows the name. A string: the user typed their own.
  const [typedKey, setTypedKey] = useState<string | null>(null)
  const [description, setDescription] = useState("")
  const [colour, setColour] = useState<BaseColour>("green")
  const pick = (picked: BaseColour | null) => setColour(picked ?? "green")
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const create = useCreateWorkspace()
  const key = typedKey ?? keyFromName(name)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setProblem(NO_PROBLEM)
    setSuggestion(null)
    create.mutate(
      { name, key: key || null, description: description || null, colour },
      {
        onSuccess: onCreated,
        onError: (error) => {
          setProblem(problemOf(error, ["name", "key", "description", "colour"]))
          setSuggestion(
            isApiError(error) ? (error.problem.suggestion ?? null) : null
          )
        },
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-6" noValidate>
          <DialogHeader>
            <DialogTitle>New workspace</DialogTitle>
            <DialogDescription>
              A workspace holds one architecture model.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <GeneralError message={problem.general} />
            <Field label="Name" error={problem.fields.name}>
              {(props) => (
                <Input
                  {...props}
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
            </Field>
            <Field
              label="Key"
              error={problem.fields.key}
              hint="Used in addresses and by agents. It cannot be changed later."
            >
              {(props) => (
                <Input
                  {...props}
                  className="font-mono"
                  value={key}
                  onChange={(e) => setTypedKey(e.target.value)}
                />
              )}
            </Field>
            {suggestion ? (
              <div className="-mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <span>
                  <span className="font-mono text-foreground">
                    {suggestion}
                  </span>{" "}
                  is free.
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setTypedKey(suggestion)
                    setSuggestion(null)
                    setProblem(NO_PROBLEM)
                  }}
                >
                  Use it
                </Button>
              </div>
            ) : null}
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
            <Field label="Colour" error={problem.fields.colour} hint="The base colour of this workspace's elements. A group can be given a colour of its own later; external elements stay grey. For the original C4 blue, pick the third colour.">
              {(props) => (
                <ColourPicker {...props} value={colour} onChange={pick} />
              )}
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Create workspace
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function EditWorkspaceDialog({
  workspace,
  onClose,
}: {
  workspace: Workspace
  onClose: () => void
}) {
  // The record the form was filled from; its version goes back with the save.
  const [base, setBase] = useState(workspace)
  const [name, setName] = useState(workspace.name)
  const [description, setDescription] = useState(workspace.description ?? "")
  const [colour, setColour] = useState(workspace.colour)
  const pick = (picked: BaseColour | null) => picked && setColour(picked)
  const [problem, setProblem] = useState(NO_PROBLEM)
  const update = useUpdateWorkspace(workspace.key)

  const reload = async (current?: Workspace) => {
    const record = current ?? (await api.workspaces.get(workspace.key))
    setBase(record)
    setName(record.name)
    setDescription(record.description ?? "")
    setColour(record.colour)
    setProblem(NO_PROBLEM)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setProblem(NO_PROBLEM)
    update.mutate(
      { ...base, name, description: description || null, colour },
      {
        onSuccess: onClose,
        onError: (error) =>
          setProblem(problemOf(error, ["name", "description", "colour"])),
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-6" noValidate>
          <DialogHeader>
            <DialogTitle>Edit workspace</DialogTitle>
            <DialogDescription>
              Key <span className="font-mono">{workspace.key}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {problem.stale ? (
              <StaleNotice
                what="workspace"
                onReload={() => reload(problem.stale?.current)}
              />
            ) : null}
            <GeneralError message={problem.general} />
            <Field label="Name" error={problem.fields.name}>
              {(props) => (
                <Input
                  {...props}
                  autoFocus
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
            <Field label="Colour" error={problem.fields.colour} hint="The base colour of this workspace's elements. A group can be given a colour of its own later; external elements stay grey.">
              {(props) => (
                <ColourPicker {...props} value={colour} onChange={pick} />
              )}
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={update.isPending || Boolean(problem.stale)}
            >
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
