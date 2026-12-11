import { useState, type DragEvent } from "react"
import { Link } from "react-router-dom"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

import type { Technology } from "@/api/types"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { technologyHref } from "./catalogue"
import { useTechnologies } from "./queries"
import { StateChip } from "./TechnologyChip"
import { TechnologyIcon } from "./TechnologyIcon"
import { TechnologySearch } from "./TechnologySearch"

// Where they were before the search became a component of its own.
export { madeMeanwhile, whyNotCreated } from "./TechnologySearch"

/** The list with one entry moved from one place to another. */
export function moved<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/**
 * The technologies of one element or relationship: an ordered list of entries of the
 * workspace's catalogue. Entries are found by name or alias and appended, moved with the
 * arrow buttons or by dragging, and removed. What the search adds or creates on the way
 * (see `TechnologySearch`) is in the catalogue at once, whether or not the form around this
 * is saved. It takes the props a `Field` hands its control.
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
  const [dragged, setDragged] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState("")
  const [searching, setSearching] = useState(false)

  const all = technologies.data ?? []
  const byId = new Map(all.map((t) => [t.id, t]))
  // What is picked is appended once: an id is never in the list twice.
  const add = (technology: Technology) => {
    if (value.includes(technology.id)) return
    onChange([...value, technology.id])
    setAnnouncement(`${technology.name} added at position ${value.length + 1}.`)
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
              // While the catalogue loads a skeleton stands for the name; the buttons still need a word.
              (technologies.isPending
                ? "this technology"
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
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Link
                          to={technologyHref(workspace, id)}
                          className="min-w-0 truncate rounded-sm font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                        />
                      }
                    >
                      {name}
                    </TooltipTrigger>
                    <TooltipContent>{`${name}: open in the catalogue`}</TooltipContent>
                  </Tooltip>
                ) : technologies.isPending ? (
                  <Skeleton className="h-4 w-24" />
                ) : (
                  <span className="min-w-0 truncate text-muted-foreground">
                    {name}
                  </span>
                )}
                {lifecycle === "deprecated" || lifecycle === "retired" ? (
                  <StateChip value={lifecycle} className="shrink-0" />
                ) : null}
                <span className="ml-auto flex shrink-0 items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move ${name} up`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move ${name} down`}
                    disabled={index === value.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      onChange(value.filter((other) => other !== id))
                      setAnnouncement(`${name} removed.`)
                    }}
                  >
                    <XIcon />
                  </Button>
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

      <Popover open={searching} onOpenChange={setSearching}>
        <PopoverTrigger
          render={
            <Button
              id={props.id}
              variant="outline"
              aria-labelledby={props["aria-labelledby"]}
              aria-invalid={props["aria-invalid"]}
              aria-describedby={props["aria-describedby"]}
              className="w-full justify-start font-normal text-muted-foreground"
            />
          }
        >
          <SearchIcon />
          Search or create a technology…
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--anchor-width) min-w-80">
          <TechnologySearch
            workspace={workspace}
            chosen={value}
            assigns
            autoFocus
            onPick={(technology) => {
              setSearching(false)
              add(technology)
            }}
          />
        </PopoverContent>
      </Popover>
      <p className="text-xs text-muted-foreground">
        New catalogue entries are kept if this edit is cancelled.
      </p>
    </div>
  )
}
