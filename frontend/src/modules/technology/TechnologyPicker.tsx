import { useState, type DragEvent } from "react"
import { Link } from "react-router-dom"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  PlusIcon,
  XIcon,
} from "lucide-react"

import { api, isApiError } from "@/api/client"
import type { Technology } from "@/api/types"
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  called,
  CATEGORIES,
  labelIn,
  matching,
  nameKey,
  technologyHref,
} from "./catalogue"
import { useTechnologies, useTechnologyMutations } from "./queries"
import { StateChip } from "./TechnologyChip"
import { TechnologyIcon } from "./TechnologyIcon"

/**
 * After a creation was refused because the name is taken: the technology of that name,
 * which someone made in the meantime and is the one to take. Nothing for any other refusal.
 */
export async function madeMeanwhile(
  error: unknown,
  name: string,
  catalogue: () => Promise<Technology[]>
): Promise<Technology | undefined> {
  if (!(isApiError(error) && error.code === "name_taken")) return undefined
  return (await catalogue()).find((t) => nameKey(t.name) === nameKey(name))
}

/** Why a technology could not be created, in words to show beside the picker. */
export const whyNotCreated = (error: unknown): string =>
  isApiError(error)
    ? (Object.values(error.fieldErrors)[0] ?? error.message)
    : "The technology could not be created."

/** The list with one entry moved from one place to another. */
export function moved<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

const iconButton =
  "flex size-6 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-30"

/**
 * The technologies of one element or relationship: an ordered list of entries of the
 * workspace's catalogue. Entries are found by name or alias and appended, moved with the
 * arrow buttons or by dragging, and removed. A name the catalogue does not have can be
 * created on the spot; the new technology is in the catalogue at once, whether or not the
 * form around this is saved. It takes the props a `Field` hands its control.
 */
export function TechnologyPicker({
  workspace,
  value,
  onChange,
  shown,
  ...props
}: {
  workspace: string
  /** The ids, in order. */
  value: string[]
  onChange: (ids: string[]) => void
  /** How many of them a diagram shows. */
  shown: number
  id?: string
  "aria-labelledby"?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const technologies = useTechnologies(workspace)
  const { create, refresh } = useTechnologyMutations(workspace)
  const [query, setQuery] = useState("")
  const [problem, setProblem] = useState("")
  const [dragged, setDragged] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState("")
  // The choices show while the search box has the focus, typed in or not.
  const [open, setOpen] = useState(false)

  const all = technologies.data ?? []
  const byId = new Map(all.map((t) => [t.id, t]))
  const text = query.trim()
  // What is chosen already is not offered again.
  const found = text ? matching(all, text) : all
  const matches = found.filter((t) => !value.includes(t.id))
  const exact = text ? called(all, text) : []
  // An alias that several technologies share: which one is meant is for the person to say.
  const ambiguous = exact.length > 1
  const creatable = text !== "" && exact.length === 0 && technologies.isSuccess

  const add = (technology: Technology) => {
    if (!value.includes(technology.id)) onChange([...value, technology.id])
    setQuery("")
    setProblem("")
    setOpen(false)
    setAnnouncement(`${technology.name} added at position ${value.length + 1}.`)
  }

  const createAndAdd = () => {
    setProblem("")
    create.mutate(
      { name: text },
      {
        onSuccess: add,
        onError: async (error) => {
          const theirs = await madeMeanwhile(error, text, () =>
            api.technologies(workspace).listAll()
          )
          if (theirs) {
            // The catalogue this picker holds does not know it yet.
            void refresh()
            return add(theirs)
          }
          setProblem(whyNotCreated(error))
        },
      }
    )
  }

  const move = (from: number, to: number) => {
    const next = moved(value, from, to)
    if (next === value) return
    onChange(next)
    setAnnouncement(
      `${byId.get(value[from])?.name ?? "Technology"} moved to position ${to + 1} of ${value.length}.`
    )
  }

  const dropOn = (index: number) => (event: DragEvent) => {
    event.preventDefault()
    if (dragged !== null) move(dragged, index)
    setDragged(null)
  }

  return (
    <div className="grid gap-2">
      {value.length > 0 ? (
        <ol aria-label="Technologies, in order" className="grid gap-1">
          {value.map((id, index) => {
            const technology = byId.get(id)
            const name =
              technology?.name ??
              (technologies.isPending
                ? "Loading…"
                : "No longer in the catalogue")
            const lifecycle = technology?.lifecycle
            return (
              <li
                key={id}
                draggable
                onDragStart={(event) => {
                  setDragged(index)
                  event.dataTransfer.effectAllowed = "move"
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={dropOn(index)}
                onDragEnd={() => setDragged(null)}
                className="flex min-w-0 items-center gap-1.5 rounded-md border bg-background py-1 pr-1 pl-1.5 text-sm data-[dragged=true]:opacity-50"
                data-dragged={dragged === index}
              >
                <GripVerticalIcon
                  aria-hidden
                  className="size-3.5 shrink-0 cursor-grab text-muted-foreground"
                />
                <TechnologyIcon
                  technology={technology ?? { name: "?" }}
                  className="size-5"
                />
                {technology ? (
                  <Link
                    to={technologyHref(workspace, id)}
                    title={`${name}: open in the catalogue`}
                    className="min-w-0 truncate rounded-sm font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="min-w-0 truncate text-muted-foreground">
                    {name}
                  </span>
                )}
                {lifecycle === "deprecated" || lifecycle === "retired" ? (
                  <StateChip value={lifecycle} className="shrink-0" />
                ) : null}
                <span className="ml-auto flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label={`Move ${name} up`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                    className={iconButton}
                  >
                    <ArrowUpIcon className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${name} down`}
                    disabled={index === value.length - 1}
                    onClick={() => move(index, index + 1)}
                    className={iconButton}
                  >
                    <ArrowDownIcon className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      onChange(value.filter((other) => other !== id))
                      setAnnouncement(`${name} removed.`)
                    }}
                    className={iconButton}
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </span>
              </li>
            )
          })}
        </ol>
      ) : null}
      {value.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Diagram shows the first {shown} technologies, then +N.
        </p>
      ) : null}
      {/* Read out by a screen reader. Not a status role: the form's own "Saved" is the pane's one status. */}
      <span aria-live="polite" data-announcement className="sr-only">
        {announcement}
      </span>

      {/* cmdk gives its input an id and a label of its own, so the field's name is handed to it. */}
      <Command
        shouldFilter={false}
        label="Technologies"
        // The choices lie over what follows, so the form does not move when they come and go.
        className="relative h-auto overflow-visible rounded-md border"
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false)
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}
      >
        <CommandInput
          onClick={() => setOpen(true)}
          aria-invalid={props["aria-invalid"]}
          aria-describedby={props["aria-describedby"]}
          value={query}
          onValueChange={(next) => {
            setOpen(true)
            setQuery(next)
            setProblem("")
          }}
          placeholder="Search or create a technology…"
        />
        <CommandList
          className={
            open
              ? "absolute top-full right-0 left-0 z-20 mt-1 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
              : "hidden"
          }
        >
          {open ? (
            <>
              {matches.map((technology) => {
                const alias = technology.aliases.find((a) =>
                  nameKey(a).includes(nameKey(text))
                )
                const also =
                  text &&
                  !nameKey(technology.name).includes(nameKey(text)) &&
                  alias
                    ? `also called ${alias}`
                    : null
                return (
                  <CommandItem
                    key={technology.id}
                    value={technology.id}
                    onSelect={() => add(technology)}
                  >
                    <TechnologyIcon technology={technology} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {technology.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[labelIn(CATEGORIES, technology.category), also]
                          .filter(Boolean)
                          .join(" · ") || "No category"}
                      </span>
                    </span>
                    <StateChip value={technology.lifecycle} />
                    <PlusIcon aria-hidden className="text-muted-foreground" />
                  </CommandItem>
                )
              })}
              {matches.length === 0 ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  {all.length === 0 && technologies.isSuccess
                    ? "The catalogue is empty. Type a name to create the first technology."
                    : found.length > 0 && text
                      ? `${found.map((t) => t.name).join(", ")} ${found.length === 1 ? "is" : "are"} already in the list.`
                      : technologies.isPending
                        ? "Loading the catalogue…"
                        : text
                          ? "No matching technologies."
                          : "Every technology of the catalogue is in the list."}
                </p>
              ) : null}
              {ambiguous && matches.length > 0 ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  Several technologies are called “{text}”. Choose the one that
                  is meant.
                </p>
              ) : null}
              {creatable ? (
                <CommandItem
                  value={`create:${text}`}
                  disabled={create.isPending}
                  onSelect={createAndAdd}
                >
                  <PlusIcon className="text-primary" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-primary">
                      Create “{text}”
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Create and assign immediately
                    </span>
                  </span>
                </CommandItem>
              ) : null}
            </>
          ) : null}
        </CommandList>
      </Command>
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : technologies.isError ? (
        <p role="alert" className="text-sm text-destructive">
          The catalogue could not be loaded: {technologies.error.message}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          New catalogue entries persist even if owner changes are cancelled.
        </p>
      )}
    </div>
  )
}
