import { useState } from "react"

import { api } from "@/api/client"
import type { DeploymentEnvironment, Model } from "@/api/types"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { whatGoesWithEnvironment } from "./deletion"
import { leaving } from "@/app/unsaved"
import { DetailsForm } from "./DetailsForm"
import { useEnvironmentMutations } from "./queries"

const NO_PROBLEM: FormProblem<DeploymentEnvironment> = { fields: {} }
const FIELDS = ["name", "description"]

/**
 * The details of one deployment environment: its name and what it is for. Without
 * `environment` it creates one.
 */
export function EnvironmentForm({
  workspace,
  model,
  environment,
  onCreated,
  onDeleted,
  onCancel,
}: {
  workspace: string
  model: Model
  environment?: DeploymentEnvironment
  onCreated: (environment: DeploymentEnvironment) => void
  onDeleted: () => void
  onCancel: () => void
}) {
  const [base, setBase] = useState(environment)
  const [name, setName] = useState(environment?.name ?? "")
  const [description, setDescription] = useState(environment?.description ?? "")
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, refresh } = useEnvironmentMutations(workspace)

  const fill = (record: DeploymentEnvironment) => {
    setBase(record)
    setName(record.name)
    setDescription(record.description ?? "")
    setProblem(NO_PROBLEM)
  }

  const reload = async () => {
    fill(
      problem.stale?.current ??
        (await api.environments(workspace).get(base!.id))
    )
    void refresh()
  }

  const dirty =
    !base || name !== base.name || description !== (base.description ?? "")

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    const values = { name, description: description || null }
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

  return (
    <DetailsForm
      title={base ? "Deployment environment" : "New deployment environment"}
      what="deployment environment"
      problem={problem}
      existing={Boolean(base)}
      unsaved={base ? dirty : name !== "" || description !== ""}
      canSave={dirty && !update.isPending && !create.isPending}
      saved={saved}
      onSubmit={submit}
      onReload={reload}
      onCancel={onCancel}
      deletion={
        base && {
          title: `Delete deployment environment "${base.name}"?`,
          body: (
            <>
              {whatGoesWithEnvironment(model, base.id)} The software systems and
              containers stay. This cannot be undone.
            </>
          ),
          pending: remove.isPending,
          error: remove.error?.message,
          onOpen: () => remove.reset(),
          onConfirm: () =>
            remove.mutate(base, { onSuccess: leaving(onDeleted) }),
        }
      }
    >
      <Field
        label="Name"
        error={problem.fields.name}
        hint="For example: Production, Staging"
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
      <Field label="Description" error={problem.fields.description}>
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value)
              setSaved(false)
            }}
          />
        )}
      </Field>
    </DetailsForm>
  )
}
