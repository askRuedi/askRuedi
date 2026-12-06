import { useMemo, useState } from "react"

import { api } from "@/api/client"
import type { Model, Relationship } from "@/api/types"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { DetailsForm } from "./DetailsForm"
import { keptTarget, labelsOf, targetChoices } from "./choices"
import { KINDS, labelOf } from "./kinds"
import { useRelationshipMutations } from "./queries"
import { Select } from "./Select"

const NO_PROBLEM: FormProblem<Relationship> = { fields: {} }
const FIELDS = ["source", "target", "description", "technology"]

/**
 * The details of one relationship: where it starts, where it points, and its label.
 * Without `relationship` it creates one, starting at `source` if given.
 */
export function RelationshipForm({
  workspace,
  model,
  relationship,
  source: startAt,
  onCreated,
  onDeleted,
  onCancel,
}: {
  workspace: string
  model: Model
  relationship?: Relationship
  source?: string
  onCreated: (relationship: Relationship) => void
  onDeleted: () => void
  onCancel: () => void
}) {
  const [base, setBase] = useState(relationship)
  const [source, setSource] = useState(relationship?.source ?? startAt ?? "")
  const [target, setTarget] = useState(relationship?.target ?? "")
  const [description, setDescription] = useState(
    relationship?.description ?? ""
  )
  const [technology, setTechnology] = useState(relationship?.technology ?? "")
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, refresh } =
    useRelationshipMutations(workspace)

  const fill = (record: Relationship) => {
    setBase(record)
    setSource(record.source)
    setTarget(record.target)
    setDescription(record.description ?? "")
    setTechnology(record.technology ?? "")
    setProblem(NO_PROBLEM)
  }

  const reload = async () => {
    fill(
      problem.stale?.current ??
        (await api.relationships(workspace).get(base!.id))
    )
    void refresh()
  }

  const dirty =
    !base ||
    source !== base.source ||
    target !== base.target ||
    description !== (base.description ?? "") ||
    technology !== (base.technology ?? "")

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    const values = {
      source,
      target,
      description: description || null,
      technology: technology || null,
    }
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

  // Both ends by kind. The lists depend on the model and the source, not on what is
  // typed, so they are computed once for those. A target is offered only if the source
  // may point at it; the one already chosen stays, so that the form shows it.
  const labels = useMemo(() => labelsOf(model), [model])
  const targets = useMemo(() => {
    const allowed = new Set(targetChoices(model, source).map((e) => e.id))
    return model.elements.filter((e) => allowed.has(e.id) || e.id === target)
  }, [model, source, target])
  const ends = (
    value: string,
    set: (id: string) => void,
    props: object,
    candidates: typeof model.elements
  ) => (
    <Select
      {...props}
      value={value}
      onChange={(e) => edited(set)(e.target.value)}
    >
      {value ? null : <option value="">Choose…</option>}
      {KINDS.map((info) => {
        const ofKind = candidates.filter((e) => e.kind === info.kind)
        if (ofKind.length === 0) return null
        return (
          <optgroup key={info.kind} label={info.plural}>
            {ofKind.map((e) => (
              <option key={e.id} value={e.id}>
                {labels.get(e.id)}
              </option>
            ))}
          </optgroup>
        )
      })}
    </Select>
  )

  return (
    <DetailsForm
      title={base ? "Relationship" : "New relationship"}
      what="relationship"
      problem={problem}
      existing={Boolean(base)}
      canSave={
        dirty &&
        source !== "" &&
        target !== "" &&
        !update.isPending &&
        !create.isPending
      }
      saved={saved}
      onSubmit={submit}
      onReload={reload}
      onCancel={onCancel}
      deletion={
        base && {
          title: "Delete this relationship?",
          body: (
            <>
              {labelOf(model, base.source)} → {labelOf(model, base.target)}. The
              elements stay. This cannot be undone.
            </>
          ),
          pending: remove.isPending,
          error: remove.error?.message,
          onOpen: () => remove.reset(),
          onConfirm: () => remove.mutate(base, { onSuccess: onDeleted }),
        }
      }
    >
      <Field label="Source" error={problem.fields.source}>
        {(props) =>
          ends(
            source,
            (id) => {
              setSource(id)
              // A target the new source cannot point at is dropped, so it is chosen again.
              setTarget(keptTarget(model, id, target))
            },
            props,
            model.elements
          )
        }
      </Field>
      <Field label="Target" error={problem.fields.target}>
        {(props) => ends(target, setTarget, props, targets)}
      </Field>
      <Field
        label="Description"
        error={problem.fields.description}
        hint="What the source does with the target, for example: Places orders using"
      >
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            autoFocus={!base}
            value={description}
            onChange={(e) => edited(setDescription)(e.target.value)}
          />
        )}
      </Field>
      <Field
        label="Technology"
        error={problem.fields.technology}
        hint="How they talk, for example: JSON/HTTPS"
      >
        {(props) => (
          <Input
            {...props}
            value={technology}
            onChange={(e) => edited(setTechnology)(e.target.value)}
          />
        )}
      </Field>
    </DetailsForm>
  )
}
