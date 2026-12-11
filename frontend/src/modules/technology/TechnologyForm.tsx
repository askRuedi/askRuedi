import { useState } from "react"
import { Link } from "react-router-dom"
import { Link2Icon } from "lucide-react"

import { api } from "@/api/client"
import type { Technology } from "@/api/types"
import { DetailsForm } from "@/app/DetailsForm"
import { Field, problemOf, type FormProblem } from "@/app/form"
import { leaving } from "@/app/unsaved"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Contributed, DetailSections } from "@/shell/DetailSections"
import { CATEGORIES, LIFECYCLES, RADARS, TECHNOLOGY_SUBJECT } from "./catalogue"
import { IconPicker } from "./IconPicker"
import { iconKind, iconName } from "./icons"
import { useTechnologyMutations } from "./queries"
import { StateChip } from "./TechnologyChip"
import { TechnologyIcon } from "./TechnologyIcon"

const NO_PROBLEM: FormProblem<Technology> = { fields: {} }
const FIELDS = [
  "name",
  "description",
  "category",
  "lifecycle",
  "radar",
  "radarRationale",
  "reviewDate",
  "website",
  "icon",
  "aliases",
  "tags",
  "notes",
]

const CATEGORY_ITEMS = [{ value: "", label: "Not specified" }, ...CATEGORIES]

/** The fields folded away under "Metadata". */
const METADATA = [
  "category",
  "aliases",
  "tags",
  "notes",
  "radarRationale",
  "reviewDate",
]

/** What the form holds: every field as the text or choice its control shows. */
type Values = {
  name: string
  description: string
  category: string
  lifecycle: Technology["lifecycle"]
  radar: Technology["radar"]
  radarRationale: string
  reviewDate: string
  website: string
  icon: string
  aliases: string
  tags: string
  notes: string
}

export const valuesOf = (t?: Technology, name = ""): Values => ({
  name: t?.name ?? name,
  description: t?.description ?? "",
  category: t?.category ?? "",
  lifecycle: t?.lifecycle ?? "unknown",
  radar: t?.radar ?? "unclassified",
  radarRationale: t?.radarRationale ?? "",
  reviewDate: t?.reviewDate ?? "",
  website: t?.website ?? "",
  icon: t?.icon ?? "",
  aliases: t?.aliases.join(", ") ?? "",
  tags: t?.tags.join(", ") ?? "",
  notes: t?.notes ?? "",
})

/** Aliases and tags are typed with commas between them. */
const listOf = (text: string) =>
  text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)

/**
 * What the form sends: its texts as the API takes them. An empty text is no value, and
 * aliases and tags are the parts between the commas.
 */
export function bodyOf(values: Values) {
  return {
    name: values.name,
    description: values.description || null,
    category: (values.category || null) as Technology["category"],
    lifecycle: values.lifecycle,
    radar: values.radar,
    radarRationale: values.radarRationale || null,
    reviewDate: values.reviewDate || null,
    website: values.website.trim() || null,
    icon: values.icon || null,
    aliases: listOf(values.aliases),
    tags: listOf(values.tags),
    notes: values.notes || null,
  }
}

/**
 * The details of one technology. Without `technology` it is an empty form that creates
 * one, starting at its name. Give it a `key` per technology.
 */
export function TechnologyForm({
  workspace,
  technology,
  name,
  usage,
  onCreated,
  onDeleted,
  onCancel,
}: {
  workspace: string
  technology?: Technology
  /** The name a new one starts with: what was typed where it was asked for. */
  name?: string
  /** Where the technology's usage is shown in full. Without it the form leaves usage out: it is on the page beside it. */
  usage?: string
  onCreated: (technology: Technology) => void
  onDeleted: () => void
  onCancel: () => void
}) {
  const [base, setBase] = useState(technology)
  const [values, setValues] = useState(() => valuesOf(technology, name))
  const [choosingIcon, setChoosingIcon] = useState(false)
  const [problem, setProblem] = useState(NO_PROBLEM)
  const [saved, setSaved] = useState(false)
  const { create, update, remove, refresh } = useTechnologyMutations(workspace)

  const fill = (record: Technology) => {
    setBase(record)
    setValues(valuesOf(record))
    setProblem(NO_PROBLEM)
  }
  const reload = async () => {
    fill(
      problem.stale?.current ??
        (await api.technologies(workspace).get(base!.id))
    )
    void refresh()
  }
  const set = (change: Partial<Values>) => {
    setValues({ ...values, ...change })
    setSaved(false)
  }
  const dirty =
    !base || JSON.stringify(values) !== JSON.stringify(valuesOf(base))

  const submit = () => {
    setProblem(NO_PROBLEM)
    setSaved(false)
    const onError = (error: unknown) => setProblem(problemOf(error, FIELDS))
    const body = bodyOf(values)
    if (base) {
      update.mutate(
        { ...base, ...body },
        {
          onSuccess: (record) => {
            fill(record)
            setSaved(true)
          },
          onError,
        }
      )
    } else {
      create.mutate(body, { onSuccess: leaving(onCreated), onError })
    }
  }

  // The figures as the catalogue has them now: they change when assignments do, not with this form.
  const used = technology ? technology.elements + technology.relationships : 0
  // The rarer fields are folded away; a problem with one of them opens the fold.
  const [more, setMore] = useState(false)
  const folded = METADATA.some((field) => problem.fields[field])
  const select = (
    field: "lifecycle" | "radar",
    list: { value: Technology["lifecycle"] | Technology["radar"] }[]
  ) => (
    <Field
      label={field === "lifecycle" ? "Lifecycle" : "Radar recommendation"}
      error={problem.fields[field]}
    >
      {(props) => (
        <Select
          value={values[field]}
          onValueChange={(value) =>
            set({ [field]: value ?? values[field] } as Partial<Values>)
          }
        >
          <SelectTrigger {...props} className="w-full">
            {/* What is chosen, as its chip: the word in its colour. */}
            <SelectValue>
              {(value: (typeof list)[number]["value"]) => (
                <StateChip value={value} />
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {list.map((entry) => (
              <SelectItem key={entry.value} value={entry.value}>
                <StateChip value={entry.value} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  )

  return (
    <DetailsForm
      title={base ? "Technology" : "New technology"}
      what="technology"
      problem={problem}
      existing={Boolean(base)}
      unsaved={base ? dirty : values.name !== ""}
      canSave={
        dirty &&
        values.name.trim() !== "" &&
        !update.isPending &&
        !create.isPending
      }
      saved={saved}
      onSubmit={submit}
      onReload={reload}
      onCancel={onCancel}
      deleteBlocked={
        base && used > 0
          ? "In use — remove or replace assignments before deleting. Setting its lifecycle to Retired keeps them."
          : undefined
      }
      deletion={
        base && used === 0
          ? {
              title: `Delete technology "${base.name}"?`,
              body: (
                <>
                  Nothing has it, so nothing else changes. It is removed from
                  this workspace's catalogue. This cannot be undone.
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
    >
      <div className="flex items-center gap-3">
        <TechnologyIcon
          technology={{
            name: values.name || "?",
            icon: values.icon || null,
            workspace,
          }}
          className="size-12 rounded-lg text-lg"
        />
        <div className="min-w-0">
          <p className="truncate text-lg leading-tight font-semibold">
            {values.name || "New technology"}
          </p>
          <p className="text-sm text-muted-foreground">
            {CATEGORIES.find((c) => c.value === values.category)?.label ??
              "No category"}
          </p>
        </div>
      </div>
      <Field label="Name" error={problem.fields.name}>
        {(props) => (
          <Input
            {...props}
            autoFocus={!base}
            value={values.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        )}
      </Field>
      <Field
        label="Icon"
        error={problem.fields.icon}
        hint={
          values.icon !== (base?.icon ?? "")
            ? "The icon changes when you save."
            : undefined
        }
      >
        {(props) => (
          <div {...props} role="group" className="grid gap-1.5">
            <div className="flex items-center gap-3 rounded-lg border p-2.5">
              <TechnologyIcon
                technology={{
                  name: values.name || "?",
                  icon: values.icon || null,
                  workspace,
                }}
                className="size-9"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{iconKind(values.icon)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {values.icon
                    ? iconName(values.icon)
                    : "The first letter of the name is shown"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setChoosingIcon(true)}
              >
                {values.icon ? "Change icon" : "Choose icon"}
              </Button>
            </div>
            {values.icon ? (
              <button
                type="button"
                onClick={() => set({ icon: "" })}
                className="justify-self-start rounded-sm text-sm text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                Remove icon
              </button>
            ) : null}
          </div>
        )}
      </Field>
      <IconPicker
        workspace={workspace}
        name={values.name}
        icon={values.icon}
        open={choosingIcon}
        onOpenChange={setChoosingIcon}
        onUse={(icon) => set({ icon })}
      />
      {select("lifecycle", LIFECYCLES)}
      {select("radar", RADARS)}
      <Field label="Description" error={problem.fields.description}>
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            value={values.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        )}
      </Field>
      <Field
        label="Website"
        error={problem.fields.website}
        hint={
          base?.website && values.website === base.website ? (
            <a
              href={base.website}
              target="_blank"
              rel="noreferrer noopener"
              className="text-link hover:underline"
            >
              Open {base.website}
            </a>
          ) : (
            "Its website or documentation: an address that starts with https:// or http://"
          )
        }
      >
        {(props) => (
          <Input
            {...props}
            type="url"
            inputMode="url"
            value={values.website}
            onChange={(e) => set({ website: e.target.value })}
          />
        )}
      </Field>
      <Accordion
        value={more || folded ? ["metadata"] : []}
        onValueChange={(open) => setMore(open.includes("metadata"))}
        className="border-y"
      >
        <AccordionItem value="metadata">
          <AccordionTrigger>
            <span>
              <span className="block font-semibold">Metadata</span>
              <span className="block text-xs font-normal text-muted-foreground">
                Category, aliases, tags, notes, rationale, review date
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="grid gap-4">
            <Field label="Category" error={problem.fields.category}>
              {(props) => (
                <Select
                  items={CATEGORY_ITEMS}
                  value={values.category}
                  onValueChange={(category) =>
                    set({ category: category ?? "" })
                  }
                >
                  <SelectTrigger {...props} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field
              label="Aliases"
              error={problem.fields.aliases}
              hint="Other names it is found by, with commas between them."
            >
              {(props) => (
                <Input
                  {...props}
                  value={values.aliases}
                  onChange={(e) => set({ aliases: e.target.value })}
                />
              )}
            </Field>
            <Field
              label="Tags"
              error={problem.fields.tags}
              hint="With commas between them."
            >
              {(props) => (
                <Input
                  {...props}
                  value={values.tags}
                  onChange={(e) => set({ tags: e.target.value })}
                />
              )}
            </Field>
            <Field label="Notes" error={problem.fields.notes}>
              {(props) => (
                <Textarea
                  {...props}
                  rows={3}
                  value={values.notes}
                  onChange={(e) => set({ notes: e.target.value })}
                />
              )}
            </Field>
            <Field
              label="Radar rationale"
              error={problem.fields.radarRationale}
              hint="Why it has this recommendation."
            >
              {(props) => (
                <Textarea
                  {...props}
                  rows={2}
                  value={values.radarRationale}
                  onChange={(e) => set({ radarRationale: e.target.value })}
                />
              )}
            </Field>
            <Field
              label="Review date"
              error={problem.fields.reviewDate}
              hint="When to look at it again."
            >
              {(props) => (
                <Input
                  {...props}
                  type="date"
                  value={values.reviewDate}
                  onChange={(e) => set({ reviewDate: e.target.value })}
                />
              )}
            </Field>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      {/* Before the buttons, as the last thing one reads of it. */}
      {base && technology && usage ? (
        <section aria-label="Usage" className="grid gap-3">
          <h3 className="text-sm font-semibold">Usage</h3>
          <dl className="grid grid-cols-3 gap-2">
            <Figure label="Elements" value={technology.elements} />
            <Figure label="Relationships" value={technology.relationships} />
            <Contributed
              workspace={workspace}
              subject={TECHNOLOGY_SUBJECT}
              subjectId={technology.id}
              place="metrics"
            />
          </dl>
          <Accordion className="border-y">
            <AccordionItem value="assignments">
              <AccordionTrigger>
                <span className="flex items-center gap-3">
                  <Link2Icon aria-hidden className="text-muted-foreground" />
                  <span>
                    <span className="block font-semibold">
                      View assignments
                    </span>
                    <span className="block text-xs font-normal text-muted-foreground">
                      {used === 0
                        ? "Nothing has it yet"
                        : `${used} direct assignment${used === 1 ? "" : "s"}`}
                    </span>
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <DetailSections
                  workspace={workspace}
                  subject={TECHNOLOGY_SUBJECT}
                  subjectId={technology.id}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Link
            to={usage}
            className="text-sm text-link hover:underline focus-visible:underline focus-visible:outline-none"
          >
            Usage and related technologies
          </Link>
        </section>
      ) : null}
    </DetailsForm>
  )
}

/** One usage figure of a technology. Other modules add theirs in the same shape. */
export function Figure({ label, value }: { label: string; value: number }) {
  return (
    <Card size="sm" className="gap-0 px-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </Card>
  )
}
