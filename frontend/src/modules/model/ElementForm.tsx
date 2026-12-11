import { useMemo, useState, type ReactNode } from "react"

import { api } from "@/api/client"
import { type ContainerType, type Element, type Model } from "@/api/types"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { DeletionNotes } from "@/shell/DeletionNotes"
import { Contributed } from "@/shell/DetailSections"
import { chosenGroup, groupChoices, labelsOf, parentChoices } from "./choices"
import { goingWith, whatGoesWith } from "./deletion"
import { leaving } from "@/app/unsaved"
import { DetailsForm } from "./DetailsForm"
import {
  CONTAINER_TYPES,
  ELEMENT_SUBJECT,
  elementIcon,
  kindInfo,
  newTitleOf,
  type KindInfo,
} from "./kinds"
import { useElementMutations } from "./queries"
import { SHOWN_ON_CARD } from "../technology/catalogue"
import { TechnologyPicker } from "../technology/TechnologyPicker"
import { paletteRowOf, tintOf } from "./c4Colour"
import { PaletteTile } from "./PaletteTile"

/** What a form for a new element starts from, before its own values are put over it. */
const NEW_ELEMENT: Element = {
  id: "",
  workspace: "",
  kind: "person",
  name: "",
  description: null,
  technologies: [],
  technology: null,
  containerType: null,
  external: null,
  parent: null,
  group: null,
  environment: null,
  instances: null,
  instanceOf: null,
  createdAt: "",
  updatedAt: "",
  version: 0,
}
const CONTAINER_TYPE_ITEMS: { value: ContainerType | ""; label: string }[] = [
  { value: "", label: "Not specified" },
  ...CONTAINER_TYPES,
]

const NO_PROBLEM: FormProblem<Element> = { fields: {} }
const FIELDS = [
  "name",
  "description",
  "external",
  "technology",
  "technologies",
  "containerType",
  "parent",
  "group",
  "environment",
  "instances",
  "instanceOf",
]

/**
 * The details of one element: name and description, and the fields of its kind. Without
 * `element` it is an empty form that creates one. Give it a `key` per element so that
 * selecting another one starts from that element's values.
 */
export function ElementForm({
  workspace,
  model,
  info,
  element,
  defaults,
  onCreated,
  onDeleted,
  onCancel,
  deletable = true,
  children,
}: {
  workspace: string
  model: Model
  info: KindInfo
  element?: Element
  /** Where a new element starts: inside this parent, external or not, in this group or environment. */
  defaults?: {
    parent?: string
    external?: boolean
    group?: string
    environment?: string
  }
  onCreated: (element: Element) => void
  onDeleted: () => void
  onCancel: () => void
  /** Whether the form offers Delete. A host that does not let elements go here turns it off. */
  deletable?: boolean
  /** Shown below the form's own fields: relationships, and what other modules know. */
  children?: ReactNode
}) {
  // The record the form was filled from; its version goes back with the save.
  const [base, setBase] = useState(element)
  const [name, setName] = useState(element?.name ?? "")
  const [description, setDescription] = useState(element?.description ?? "")
  const [technologies, setTechnologies] = useState(element?.technologies ?? [])
  const [containerType, setContainerType] = useState<ContainerType | "">(
    element?.containerType ?? ""
  )
  const [external, setExternal] = useState(
    element?.external ?? defaults?.external ?? false
  )
  const [parent, setParent] = useState(
    element?.parent ?? defaults?.parent ?? ""
  )
  const [picked, setGroup] = useState(element?.group ?? defaults?.group ?? "")
  const [instances, setInstances] = useState(element?.instances ?? "1")
  const [instanceOf, setInstanceOf] = useState(element?.instanceOf ?? "")
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, refresh } = useElementMutations(workspace)

  const what = info.singular.toLowerCase()
  const hasParent = info.parentKinds.length > 0
  const isInstance = Boolean(info.instantiates)
  // A deployment element stays in its environment: the one it has, its parent's, or the one it was started in.
  const given =
    base?.environment ??
    model.elements.find((e) => e.id === (defaults?.parent ?? ""))
      ?.environment ??
    defaults?.environment ??
    null
  // Started without one, a new deployment element is given its environment in the form.
  const [chosen, setChosen] = useState("")
  const choosesEnvironment = info.deployment && !base && !given
  const environment = given ?? (chosen || null)
  // The lists depend on the model, not on what is typed: computed once per model.
  const labels = useMemo(() => labelsOf(model), [model])
  const parents = useMemo(
    () => parentChoices(model, info, base, environment),
    [model, info, base, environment]
  )
  // An element can be in one of the groups of its parent; a top-level one, in the workspace's.
  const groups = groupChoices(model, parent)
  // A group deleted since it was picked is no longer chosen: the form shows and saves None.
  const group = chosenGroup(model, parent, picked)
  const instantiable = model.elements.filter(
    (e) => e.kind === info.instantiates
  )
  const parentWord = info.parentKinds
    .map((kind) => kindInfo(kind)?.singular.toLowerCase())
    .join(" or ")

  const fill = (record: Element) => {
    setBase(record)
    setName(record.name)
    setDescription(record.description ?? "")
    setTechnologies(record.technologies)
    setContainerType(record.containerType ?? "")
    setExternal(record.external ?? false)
    setParent(record.parent ?? "")
    setGroup(record.group ?? "")
    setInstances(record.instances ?? "1")
    setInstanceOf(record.instanceOf ?? "")
    setProblem(NO_PROBLEM)
  }

  const reload = async () => {
    fill(
      problem.stale?.current ??
        (await api.elements(workspace, info.collection).get(base!.id))
    )
    void refresh()
  }

  const dirty =
    !base ||
    name !== base.name ||
    description !== (base.description ?? "") ||
    technologies.join() !== base.technologies.join() ||
    (info.fields.containerType &&
      containerType !== (base.containerType ?? "")) ||
    (info.fields.external && external !== (base.external ?? false)) ||
    parent !== (base.parent ?? "") ||
    group !== (base.group ?? "") ||
    (info.fields.instances && instances !== (base.instances ?? "1"))
  const complete =
    (!hasParent || info.parentOptional || parent !== "") &&
    (!info.deployment || environment !== null) &&
    (!isInstance || instanceOf !== "")

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    const values = {
      // An instance goes by the name of what it is an instance of; what was read goes back unchanged.
      name: isInstance ? (base?.name ?? null) : name,
      description: isInstance ? null : description || null,
      technologies,
      containerType: info.fields.containerType ? containerType || null : null,
      external: info.fields.external ? external : null,
      parent: hasParent ? parent || null : null,
      group: group || null,
      instances: info.fields.instances ? instances || null : null,
      instanceOf: isInstance ? instanceOf : null,
      // Only a node at the top says which environment it is in; the others take their parent's.
      environment: info.deployment && !parent ? environment : null,
    }
    if (base) {
      update.mutate(
        {
          ...base,
          ...values,
          name: isInstance ? base.name : name,
          environment: base.environment,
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
        { kind: info.kind, body: values },
        { onSuccess: leaving(onCreated), onError }
      )
    }
  }

  // The icon's tile is in the colours the element has, or will have once saved as it stands.
  const Icon = elementIcon(info.kind, containerType || null)
  const drawn = {
    ...(base ?? NEW_ELEMENT),
    kind: info.kind,
    external: info.fields.external ? external : null,
    parent: parent || null,
    group: group || null,
  }
  const paletteRow = paletteRowOf(model, drawn)

  const edited =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setSaved(false)
    }

  const instantiableItems = instantiable.map((candidate) => ({
    value: candidate.id,
    label: labels.get(candidate.id),
  }))
  const environmentItems = model.deploymentEnvironments.map((env) => ({
    value: env.id,
    label: env.name,
  }))
  const parentItems = [
    ...(info.parentOptional
      ? [{ value: "", label: "None: at the top of the environment" }]
      : []),
    ...parents.map((candidate) => ({
      value: candidate.id,
      label: labels.get(candidate.id),
    })),
  ]
  const groupItems = [
    { value: "", label: "None" },
    ...groups.map((candidate) => ({
      value: candidate.id,
      label: candidate.name,
    })),
  ]

  return (
    <DetailsForm
      icon={
        Icon ? (
          <PaletteTile
            row={paletteRow}
            icon={Icon}
            className={tintOf(model, drawn)}
          />
        ) : undefined
      }
      title={base ? info.singular : newTitleOf(info, external)}
      what={what}
      problem={problem}
      existing={Boolean(base)}
      unsaved={
        base
          ? dirty
          : name !== "" || description !== "" || technologies.length > 0
      }
      canSave={dirty && complete && !update.isPending && !create.isPending}
      saved={saved}
      onSubmit={submit}
      onReload={reload}
      onCancel={onCancel}
      deletion={
        base && deletable
          ? {
              title: `Delete ${what} "${base.name}"?`,
              body: (
                <>
                  It is removed from this workspace's model.{" "}
                  {whatGoesWith(model, base.id)}{" "}
                  <DeletionNotes
                    workspace={workspace}
                    subject={ELEMENT_SUBJECT}
                    subjectIds={[...goingWith(model, base.id)]}
                  />{" "}
                  This cannot be undone.
                </>
              ),
              pending: remove.isPending,
              error: remove.error?.message,
              onOpen: () => remove.reset(),
              onConfirm: () =>
                remove.mutate(base, { onSuccess: leaving(onDeleted) }),
            }
          : undefined
      }
      after={children}
    >
      {isInstance ? (
        <Field
          label="Instance of"
          error={problem.fields.instanceOf ?? problem.fields.name}
          hint={
            base
              ? "An instance goes by this name. What it is an instance of cannot change."
              : `The ${kindInfo(info.instantiates)?.singular.toLowerCase()} that runs here.`
          }
        >
          {(props) => (
            <Select
              items={instantiableItems}
              value={instanceOf || null}
              onValueChange={(id) => edited(setInstanceOf)(id ?? "")}
              disabled={Boolean(base)}
            >
              <SelectTrigger {...props} autoFocus={!base} className="w-full">
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {instantiableItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : (
        <>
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
        </>
      )}
      {info.fields.containerType ? (
        <Field label="Type" error={problem.fields.containerType}>
          {(props) => (
            <Select
              items={CONTAINER_TYPE_ITEMS}
              value={containerType}
              onValueChange={(type) => edited(setContainerType)(type ?? "")}
            >
              <SelectTrigger {...props} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CONTAINER_TYPE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : null}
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
            shown={SHOWN_ON_CARD}
          />
        )}
      </Field>
      {info.fields.instances ? (
        <Field
          label="Instances"
          error={problem.fields.instances}
          hint="How many there are: a number or a range, such as 4, 1..3 or 1..N"
        >
          {(props) => (
            <Input
              {...props}
              value={instances}
              onChange={(e) => edited(setInstances)(e.target.value)}
            />
          )}
        </Field>
      ) : null}
      {choosesEnvironment ? (
        <Field
          label="Environment"
          error={problem.fields.environment}
          hint="The deployment environment it belongs to."
        >
          {(props) => (
            <Select
              items={environmentItems}
              value={chosen || null}
              onValueChange={(id) => {
                edited(setChosen)(id ?? "")
                // A parent is a node of the environment it was chosen in.
                setParent("")
              }}
            >
              <SelectTrigger {...props} className="w-full">
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {environmentItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : null}
      {hasParent ? (
        <Field
          label="Parent"
          error={
            problem.fields.parent ??
            (choosesEnvironment ? undefined : problem.fields.environment)
          }
          hint={
            !base ? (
              `The ${parentWord} it sits inside.`
            ) : parent === (base.parent ?? "") ? (
              `Choosing another ${parentWord} moves it there.`
            ) : (
              // Before a move is saved: what it takes along, and what other modules make of it.
              <>
                Saving moves it there, with everything inside it. It keeps its
                relationships; its group stays behind.{" "}
                <Contributed
                  workspace={workspace}
                  subject={ELEMENT_SUBJECT}
                  subjectId={base.id}
                  place="move"
                />
              </>
            )
          }
        >
          {(props) => (
            <Select
              items={parentItems}
              value={info.parentOptional ? parent : parent || null}
              onValueChange={(id) => {
                edited(setParent)(id ?? "")
                // The group belongs to the parent it was chosen under.
                setGroup("")
              }}
            >
              <SelectTrigger {...props} className="w-full">
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {parentItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : null}
      {info.fields.external ? (
        <Field label="External" error={problem.fields.external}>
          {(props) => (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                {...props}
                checked={external}
                onCheckedChange={(checked) =>
                  edited(setExternal)(checked === true)
                }
              />
              {info.kind === "person"
                ? "External person: outside the organisation, such as a customer or a partner"
                : "External system: owned and run by someone else"}
            </label>
          )}
        </Field>
      ) : null}
      {info.fields.group ? (
        <Field
          label="Group"
          error={problem.fields.group}
          hint={
            groups.length > 0
              ? undefined
              : parent
                ? "None yet. Add one with the + on the parent in the tree."
                : "None yet. Add one in Groups at the top of the tree."
          }
        >
          {(props) => (
            <Select
              items={groupItems}
              value={group}
              onValueChange={(id) => edited(setGroup)(id ?? "")}
            >
              <SelectTrigger {...props} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {groupItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      ) : null}
    </DetailsForm>
  )
}
