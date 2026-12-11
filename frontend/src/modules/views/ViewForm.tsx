import { useState } from "react"
import { Link } from "react-router-dom"

import { api } from "@/api/client"
import type { Kind, Model, ViewDetail, ViewKind } from "@/api/types"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { DetailsForm } from "../model/DetailsForm"
import { labelOf } from "../model/kinds"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { modulePath } from "@/shell/module"
import { defaultName, KIND_LABEL, scopeChoices, viewKindInfo } from "./kinds"
import { useViewMutations } from "./queries"

const NO_PROBLEM: FormProblem<ViewDetail> = { fields: {} }
/** The fields of the form: what an error about any other field is shown as. */
export const VIEW_FIELDS = ["name", "description", "scope", "kind"]

/** What the scope of a kind of view is called to the person choosing it. */
const scopeWord = (scopeKind: Kind) =>
  scopeKind === "container" ? "container" : "software system"

/**
 * The fields of the form. A new view chooses its scope (a landscape has none); an existing
 * view shows its kind and scope as text, because neither can change.
 */
export function ViewFields({
  workspace,
  model,
  kind,
  existing,
  scope,
  onScope,
  name,
  onName,
  description,
  onDescription,
  problem,
}: {
  workspace: string
  model: Model
  kind: ViewKind
  existing?: ViewDetail
  scope: string
  onScope: (scope: string) => void
  name: string
  onName: (name: string) => void
  description: string
  onDescription: (description: string) => void
  problem: FormProblem<unknown>
}) {
  const scopeKind = viewKindInfo(kind)?.scopeKind
  const choices = scopeChoices(model, kind)
  return (
    <>
      {existing ? (
        <dl className="grid gap-1 text-sm">
          <div className="flex gap-2">
            <dt className="text-muted-foreground">Kind</dt>
            <dd>{KIND_LABEL[kind]}</dd>
          </div>
          {existing.scope ? (
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Scope</dt>
              <dd className="min-w-0">
                <Link
                  to={`${modulePath(workspace, "model")}?element=${encodeURIComponent(existing.scope)}`}
                  className="underline underline-offset-2"
                >
                  {labelOf(model, existing.scope)}
                </Link>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : scopeKind ? (
        <Field
          label="Scope"
          error={problem.fields.scope}
          hint={`The ${scopeWord(scopeKind)} this view is about.`}
        >
          {(props) => (
            <Select
              items={choices.map((c) => ({ value: c.id, label: c.label }))}
              value={scope || null}
              onValueChange={(scope) => onScope(scope ?? "")}
            >
              <SelectTrigger {...props} autoFocus className="w-full">
                <SelectValue placeholder={`Choose a ${scopeWord(scopeKind)}`} />
              </SelectTrigger>
              <SelectContent>
                {choices.map((choice) => (
                  <SelectItem key={choice.id} value={choice.id}>
                    {choice.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : null}
      <Field label="Name" error={problem.fields.name}>
        {(props) => (
          <Input
            {...props}
            autoFocus={!existing && !scopeKind}
            value={name}
            onChange={(e) => onName(e.target.value)}
          />
        )}
      </Field>
      <Field label="Description" error={problem.fields.description}>
        {(props) => (
          <Textarea
            {...props}
            rows={4}
            value={description}
            onChange={(e) => onDescription(e.target.value)}
          />
        )}
      </Field>
    </>
  )
}

/**
 * The details of one view: its name and description. Without `view` it creates one of
 * `defaults.kind`, about `defaults.scope` if that is given; its name follows the scope
 * until it is edited. Give it a `key` per view so that opening another starts afresh.
 */
export function ViewForm({
  workspace,
  model,
  view,
  defaults,
  onCreated,
  onDeleted,
  onCancel,
}: {
  workspace: string
  model: Model
  view?: ViewDetail
  defaults?: { kind: ViewKind; scope?: string }
  onCreated: (view: ViewDetail) => void
  onDeleted: () => void
  onCancel: () => void
}) {
  // The record the form was filled from; its version goes back with the save.
  const [base, setBase] = useState(view)
  const [scope, setScope] = useState(defaults?.scope ?? "")
  // The name as typed; until it is edited, the form shows the default for the scope.
  const [typed, setTyped] = useState<string | null>(null)
  const [name, setName] = useState(view?.name ?? "")
  const [description, setDescription] = useState(view?.description ?? "")
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, reloaded } = useViewMutations(workspace)

  const kind = base?.kind ?? defaults?.kind ?? "system_landscape"
  const scopeName = model.elements.find((e) => e.id === scope)?.name
  const shownName = base ? name : (typed ?? defaultName(kind, scopeName))

  const fill = (record: ViewDetail) => {
    setBase(record)
    setName(record.name)
    setDescription(record.description ?? "")
    setProblem(NO_PROBLEM)
  }

  const reload = async () => {
    const record =
      problem.stale?.current ?? (await api.views(workspace).get(base!.id))
    fill(record)
    void reloaded(record)
  }

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) =>
      setProblem(problemOf(error, VIEW_FIELDS))
    if (base) {
      update.mutate(
        {
          id: base.id,
          name,
          description: description || null,
          version: base.version,
        },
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
        {
          kind,
          scope: scope || null,
          name: shownName,
          description: description || null,
        },
        { onSuccess: onCreated, onError }
      )
    }
  }

  const changed =
    base && (name !== base.name || description !== (base.description ?? ""))
  const needsScope = Boolean(viewKindInfo(kind)?.scopeKind) && scope === ""

  return (
    <DetailsForm
      title={base ? "View" : `New ${KIND_LABEL[kind].toLowerCase()}`}
      what="view"
      problem={problem}
      existing={Boolean(base)}
      canSave={
        base
          ? Boolean(changed) && !update.isPending
          : !needsScope && !create.isPending
      }
      saved={saved}
      saveLabel={base ? "Save" : "Create view"}
      deleteLabel="Delete view"
      onSubmit={submit}
      onReload={reload}
      onCancel={onCancel}
      deletion={
        base && {
          title: `Delete view "${base.name}"?`,
          body: "The model is not changed. This cannot be undone.",
          pending: remove.isPending,
          error: remove.error?.message,
          onOpen: () => remove.reset(),
          onConfirm: () => remove.mutate({ view: base, leave: onDeleted }),
        }
      }
    >
      <ViewFields
        workspace={workspace}
        model={model}
        kind={kind}
        existing={base}
        scope={scope}
        onScope={(next) => {
          setScope(next)
          setProblem(NO_PROBLEM)
        }}
        name={shownName}
        onName={(next) => {
          if (base) setName(next)
          else setTyped(next)
          setSaved(false)
        }}
        description={description}
        onDescription={(next) => {
          setDescription(next)
          setSaved(false)
        }}
        problem={problem}
      />
    </DetailsForm>
  )
}
