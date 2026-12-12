import { CheckIcon, PlusIcon } from "lucide-react"
import { useState } from "react"

import type { Kind, Model, ViewDetail, ViewKind } from "@/api/types"
import { Field, type FormProblem, problemOf } from "@/app/form"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { defaultName, KIND_ICON, scopeChoices, VIEW_KINDS } from "./kinds"
import { useViewMutations } from "./queries"

const NO_PROBLEM: FormProblem<ViewDetail> = { fields: {} }
/** The fields of the dialog: what an error about any other field is shown as. */
const FIELDS = ["name", "scope", "kind"]

/** What the scope of a kind of view is called to the person choosing it. */
const scopeWord = (scopeKind: Kind) =>
  scopeKind === "container" ? "container" : "software system"

/**
 * The dialog that creates a view: the C4 level, what the view is about where the level has
 * a scope, and its name, which follows level and scope until it is typed. `defaults` is the
 * level it opens with, and the scope when the view was started from an element. Cancelling
 * changes nothing.
 */
export function CreateView({
  workspace,
  model,
  defaults,
  onCreated,
  onCancel,
}: {
  workspace: string
  model: Model
  defaults: { kind: ViewKind; scope?: string }
  onCreated: (view: ViewDetail) => void
  onCancel: () => void
}) {
  const [kind, setKind] = useState(defaults.kind)
  const [scope, setScope] = useState(defaults.scope ?? "")
  // The name as typed; until it is, the dialog shows the default for level and scope.
  const [typed, setTyped] = useState<string | null>(null)
  const [problem, setProblem] = useState(NO_PROBLEM)
  const { create } = useViewMutations(workspace)

  const info = VIEW_KINDS.find((k) => k.kind === kind)!
  const choices = scopeChoices(model, kind)
  const scopeName = model.elements.find((e) => e.id === scope)?.name
  const name = typed ?? defaultName(kind, scopeName)
  const needsScope = info.scopeKind !== null && scope === ""

  const choose = (next: ViewKind) => {
    const nextKind = VIEW_KINDS.find((k) => k.kind === next)!
    // A scope of the wrong kind for the new level cannot stay.
    if (nextKind.scopeKind !== info.scopeKind) setScope("")
    setKind(next)
    setProblem(NO_PROBLEM)
  }

  const submit = () => {
    setProblem(NO_PROBLEM)
    create.mutate(
      { kind, scope: scope || null, name, description: null },
      {
        onSuccess: onCreated,
        onError: (error) => setProblem(problemOf(error, FIELDS)),
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-h-[92svh] gap-4 overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">Create view</DialogTitle>
          <DialogDescription>
            Choose the architecture level and scope.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div role="radiogroup" aria-label="C4 level" className="grid gap-2">
            {VIEW_KINDS.map((k) => {
              const Icon = KIND_ICON[k.kind]
              const chosen = k.kind === kind
              return (
                <button
                  key={k.kind}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => choose(k.kind)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                    chosen && "border-primary bg-primary/5 hover:bg-primary/5"
                  )}
                >
                  <Icon className="size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {k.title}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {k.hint}
                    </span>
                  </span>
                  {chosen ? (
                    <CheckIcon aria-hidden className="size-4 text-primary" />
                  ) : null}
                </button>
              )
            })}
          </div>
          {info.scopeKind ? (
            <Field
              label="Scope"
              error={problem.fields.scope}
              hint={
                choices.length === 0
                  ? `The model has no ${scopeWord(info.scopeKind)} yet.`
                  : `The ${scopeWord(info.scopeKind)} this view is about.`
              }
            >
              {(props) => (
                <Select
                  items={choices.map((c) => ({ value: c.id, label: c.label }))}
                  value={scope || null}
                  onValueChange={(next) => {
                    setScope(next ?? "")
                    setProblem(NO_PROBLEM)
                  }}
                >
                  <SelectTrigger {...props} className="w-full">
                    <SelectValue
                      placeholder={`Choose a ${scopeWord(info.scopeKind!)}`}
                    />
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
                value={name}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}
          </Field>
          {problem.general ? (
            <Alert variant="destructive">
              <AlertDescription>{problem.general}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={needsScope || name.trim() === "" || create.isPending}
            >
              <PlusIcon data-icon="inline-start" />
              Create view
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
