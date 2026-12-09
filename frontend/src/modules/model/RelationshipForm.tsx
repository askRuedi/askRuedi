import { useMemo, useState, type ReactNode } from "react"

import { api } from "@/api/client"
import type { Model, Relationship } from "@/api/types"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { ArrowLeftRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { leaving } from "@/app/unsaved"
import { SHOWN_ON_LINE, shortList } from "../technology/catalogue"
import { useTechnologies } from "../technology/queries"
import { TechnologyPicker } from "../technology/TechnologyPicker"
import { DetailsForm } from "./DetailsForm"
import { keptTarget, labelsOf, targetChoices } from "./choices"
import { ElementPicker } from "./ElementPicker"
import { labelOf } from "./kinds"
import { useRelationshipMutations } from "./queries"

const NO_PROBLEM: FormProblem<Relationship> = { fields: {} }
const FIELDS = ["source", "target", "description", "technology", "technologies"]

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
  children,
}: {
  workspace: string
  model: Model
  relationship?: Relationship
  source?: string
  /** Shown below the form's own fields: what else the host knows about the relationship. */
  children?: ReactNode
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
  const [technologies, setTechnologies] = useState(
    relationship?.technologies ?? []
  )
  const catalogue = useTechnologies(workspace).data
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, refresh } =
    useRelationshipMutations(workspace)

  const fill = (record: Relationship) => {
    setBase(record)
    setSource(record.source)
    setTarget(record.target)
    setDescription(record.description ?? "")
    setTechnologies(record.technologies)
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
    technologies.join() !== base.technologies.join()

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    const values = {
      source,
      target,
      description: description || null,
      technologies,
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
      create.mutate(values, { onSuccess: leaving(onCreated), onError })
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
  // The ends can change places where the target may point back at the source.
  const reversible =
    source !== "" &&
    target !== "" &&
    targetChoices(model, target).some((e) => e.id === source)

  return (
    <DetailsForm
      title={base ? "Relationship" : "New relationship"}
      what="relationship"
      problem={problem}
      existing={Boolean(base)}
      unsaved={base ? dirty : description !== "" || technologies.length > 0}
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
          onConfirm: () =>
            remove.mutate(base, { onSuccess: leaving(onDeleted) }),
        }
      }
      after={children}
    >
      <Field label="Source" error={problem.fields.source}>
        {(props) => (
          <ElementPicker
            {...props}
            labels={labels}
            candidates={model.elements}
            value={source}
            onChange={(id) => {
              edited(setSource)(id)
              // A target the new source cannot point at is dropped, so it is chosen again.
              setTarget(keptTarget(model, id, target))
            }}
          />
        )}
      </Field>
      <Field label="Target" error={problem.fields.target}>
        {(props) => (
          <ElementPicker
            {...props}
            labels={labels}
            candidates={targets}
            value={target}
            onChange={edited(setTarget)}
          />
        )}
      </Field>
      {reversible ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() => {
            edited(setSource)(target)
            setTarget(source)
          }}
        >
          <ArrowLeftRightIcon />
          Reverse direction
        </Button>
      ) : null}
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
        label="Technologies"
        error={problem.fields.technologies ?? problem.fields.technology}
      >
        {(props) => (
          <TechnologyPicker
            {...props}
            workspace={workspace}
            value={technologies}
            onChange={edited(setTechnologies)}
            shown={SHOWN_ON_LINE}
          />
        )}
      </Field>
      {description || technologies.length > 0 ? (
        <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Diagram label:{" "}
          {[
            description,
            technologies.length > 0 &&
              `[${
                shortList(
                  technologies.map(
                    (id) => catalogue?.find((t) => t.id === id)?.name ?? "…"
                  ),
                  SHOWN_ON_LINE
                ).text
              }]`,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      ) : null}
    </DetailsForm>
  )
}
