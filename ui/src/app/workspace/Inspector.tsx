import { useState, type FormEvent } from "react"

import { api } from "@/api/client"
import { LOCATIONS, type Element, type Location } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDelete } from "../ConfirmDelete"
import {
  Field,
  GeneralError,
  problemOf,
  StaleNotice,
  type FormProblem,
} from "../form"
import { useElementMutations } from "../queries"
import type { KindInfo } from "./kinds"

const NO_PROBLEM: FormProblem<Element> = { fields: {} }
const FIELDS = ["name", "description", "location"]

/**
 * The right pane's form: one element's name, description and location. Without `element`
 * it is an empty form that creates one. Give it a `key` per element so that selecting
 * another one starts from that element's values.
 */
export function Inspector({
  workspace,
  info,
  element,
  onCreated,
  onDeleted,
  onCancel,
}: {
  workspace: string
  info: KindInfo
  element?: Element
  onCreated: (element: Element) => void
  onDeleted: () => void
  onCancel: () => void
}) {
  // The record the form was filled from; its version goes back with the save.
  const [base, setBase] = useState(element)
  const [name, setName] = useState(element?.name ?? "")
  const [description, setDescription] = useState(element?.description ?? "")
  const [location, setLocation] = useState<Location>(
    element?.location ?? "internal"
  )
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const { create, update, remove, refresh } = useElementMutations(
    workspace,
    info.collection
  )
  const what = info.singular.toLowerCase()

  const fill = (record: Element) => {
    setBase(record)
    setName(record.name)
    setDescription(record.description ?? "")
    setLocation(record.location)
    setProblem(NO_PROBLEM)
  }

  const reload = async (current?: Element) => {
    fill(
      current ?? (await api.elements(workspace, info.collection).get(base!.id))
    )
    void refresh()
  }

  const dirty =
    !base ||
    name !== base.name ||
    description !== (base.description ?? "") ||
    location !== base.location

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    const values = { name, description: description || null, location }
    if (base) {
      update.mutate(
        { ...base, ...values },
        {
          onSuccess: (record) => {
            fill(record)
            setSaved(true)
          },
          onError,
        }
      )
    } else {
      create.mutate(values, { onSuccess: onCreated, onError })
    }
  }

  const edited =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setSaved(false)
    }

  return (
    <>
      <form onSubmit={submit} noValidate className="flex h-full flex-col">
        <div className="border-b px-4 py-3">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {base ? info.singular : `New ${what}`}
          </h2>
        </div>
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
          {problem.stale ? (
            <StaleNotice
              what={what}
              onReload={() => reload(problem.stale?.current)}
            />
          ) : null}
          <GeneralError message={problem.general} />
          <Field label="Name" error={problem.fields.name}>
            {(props) => (
              <Input
                {...props}
                autoFocus={!base}
                value={name}
                onChange={(e) => edited(setName)(e.target.value)}
              />
            )}
          </Field>
          <Field label="Description" error={problem.fields.description}>
            {(props) => (
              <Textarea
                {...props}
                rows={4}
                value={description}
                onChange={(e) => edited(setDescription)(e.target.value)}
              />
            )}
          </Field>
          <Field label="Location" error={problem.fields.location}>
            {({ id, ...props }) => (
              <RadioGroup
                {...props}
                aria-labelledby={`${id}-label`}
                value={location}
                onValueChange={(value) =>
                  edited(setLocation)(value as Location)
                }
                className="gap-2"
              >
                <span id={`${id}-label`} className="sr-only">
                  Location
                </span>
                {LOCATIONS.map((option) => (
                  <label
                    key={option}
                    className="flex items-center gap-2 text-sm capitalize"
                  >
                    <RadioGroupItem value={option} />
                    {option}
                  </label>
                ))}
              </RadioGroup>
            )}
          </Field>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button
              type="submit"
              disabled={
                !dirty ||
                update.isPending ||
                create.isPending ||
                Boolean(problem.stale)
              }
            >
              Save
            </Button>
            {base ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  remove.reset()
                  setConfirmingDelete(true)
                }}
              >
                Delete
              </Button>
            ) : (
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
        </div>
      </form>
      {base ? (
        <ConfirmDelete
          open={confirmingDelete}
          title={`Delete ${what} "${base.name}"?`}
          pending={remove.isPending}
          error={remove.error?.message}
          onClose={() => setConfirmingDelete(false)}
          onConfirm={() => remove.mutate(base, { onSuccess: onDeleted })}
        >
          It is removed from this workspace's model. This cannot be undone.
        </ConfirmDelete>
      ) : null}
    </>
  )
}
