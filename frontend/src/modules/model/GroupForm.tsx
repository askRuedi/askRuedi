import { useState } from "react"
import { Link } from "react-router-dom"

import { api } from "@/api/client"
import type { BaseColour, Group, Model } from "@/api/types"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { Input } from "@/components/ui/input"
import { leaving } from "@/app/unsaved"
import { ColourPicker } from "@/app/colours"
import { DetailsForm } from "./DetailsForm"
import { kindInfo, labelOf } from "./kinds"
import { useSelectionHref } from "./links"
import { useGroupMutations } from "./queries"

const NO_PROBLEM: FormProblem<Group> = { fields: {} }
const FIELDS = ["name", "parent", "colour"]

/**
 * The details of one group: its name, its colour and who is in it. Without `group` it creates one,
 * for the children of `parent` or, without a parent, for people and software systems.
 */
export function GroupForm({
  workspace,
  model,
  group,
  parent,
  onCreated,
  onDeleted,
  onCancel,
}: {
  workspace: string
  model: Model
  group?: Group
  parent?: string
  onCreated: (group: Group) => void
  onDeleted: () => void
  onCancel: () => void
}) {
  const [base, setBase] = useState(group)
  const [name, setName] = useState(group?.name ?? "")
  const [colour, setColour] = useState<BaseColour | null>(group?.colour ?? null)
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, refresh } = useGroupMutations(workspace)
  const href = useSelectionHref()

  const parentId = base ? base.parent : (parent ?? null)
  const owner = model.elements.find((e) => e.id === parentId)
  const holds = owner
    ? owner.kind === "software_system"
      ? `The containers of ${labelOf(model, owner.id)}.`
      : `The components of ${labelOf(model, owner.id)}.`
    : "People and software systems."
  const members = base ? model.elements.filter((e) => e.group === base.id) : []

  const fill = (record: Group) => {
    setBase(record)
    setName(record.name)
    setColour(record.colour ?? null)
    setProblem(NO_PROBLEM)
  }

  const reload = async () => {
    fill(problem.stale?.current ?? (await api.groups(workspace).get(base!.id)))
    void refresh()
  }

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    if (base) {
      update.mutate(
        { ...base, name, colour },
        {
          onSuccess: (record) => {
            fill(record)
            setSaved(true)
          },
          onError,
        }
      )
    } else {
      create.mutate(
        { name, parent: parentId, colour },
        { onSuccess: leaving(onCreated), onError }
      )
    }
  }

  const changed =
    name !== (base?.name ?? "") || colour !== (base?.colour ?? null)

  return (
    <DetailsForm
      title={base ? "Group" : "New group"}
      what="group"
      problem={problem}
      existing={Boolean(base)}
      unsaved={changed}
      canSave={(!base || changed) && !update.isPending && !create.isPending}
      saved={saved}
      onSubmit={submit}
      onReload={reload}
      onCancel={onCancel}
      deletion={
        base && {
          title: `Delete group "${base.name}"?`,
          body:
            members.length === 0
              ? "Nobody is in it. This cannot be undone."
              : `Its ${members.length === 1 ? "member stays" : `${members.length} members stay`} in the model, ungrouped. This cannot be undone.`,
          pending: remove.isPending,
          error: remove.error?.message,
          onOpen: () => remove.reset(),
          onConfirm: () =>
            remove.mutate(base, { onSuccess: leaving(onDeleted) }),
        }
      }
      after={
        base ? (
          <section className="grid gap-2 border-t pt-4">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Members
            </h3>
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nobody yet. Put an element into this group with its Group field,
                or add one from the group's row on the left.
              </p>
            ) : (
              <ul className="grid gap-1">
                {members.map((member) => {
                  const info = kindInfo(member.kind)
                  return (
                    <li key={member.id}>
                      <Link
                        to={href({ element: member.id })}
                        className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted"
                      >
                        {info ? (
                          <info.icon className="size-4 shrink-0 text-muted-foreground" />
                        ) : null}
                        <span className="min-w-0 truncate">{member.name}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ) : null
      }
    >
      <Field
        label="Name"
        error={problem.fields.name ?? problem.fields.parent}
        hint={`Groups: ${holds}`}
      >
        {(props) => (
          <Input
            {...props}
            autoFocus={!base}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setSaved(false)
            }}
          />
        )}
      </Field>
      <Field
        label="Colour"
        error={problem.fields.colour}
        hint="The elements in this group, and what is inside them, are drawn in shades of it instead of the workspace's colour. External elements stay grey."
      >
        {(props) => (
          <ColourPicker
            {...props}
            none="The workspace's colour"
            value={colour}
            onChange={(picked) => {
              setColour(picked)
              setSaved(false)
            }}
          />
        )}
      </Field>
    </DetailsForm>
  )
}
