import { useState } from "react"
import { PlusIcon } from "lucide-react"

import { api, isApiError } from "@/api/client"
import type { Starter, Technology } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { CATEGORIES, labelIn, nameKey } from "./catalogue"
import { searchSections, SECTION_SIZE } from "./icons"
import { useStarters, useTechnologies, useTechnologyMutations } from "./queries"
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

/** Why a technology could not be created, in words to show beside the search. */
export const whyNotCreated = (error: unknown): string =>
  isApiError(error)
    ? (Object.values(error.fieldErrors)[0] ?? error.message)
    : "The technology could not be created."

/**
 * The one way to find a technology, wherever one is wanted: a search box and, under it, what
 * the text finds in three parts that are never mixed. "In this workspace" are entries of
 * the catalogue. "Suggested technologies" are well-known ones Ruedi ships that the
 * workspace does not have; picking one adds it to the catalogue with its logo. "Create …
 * from scratch" makes a technology of exactly the text typed, with nothing filled in.
 *
 * An element's or relationship's list uses it with `assigns`; the catalogue uses it to add
 * an entry, and gives `onScratch` to open the new technology's form instead of creating at once.
 */
export function TechnologySearch({
  workspace,
  chosen = [],
  assigns,
  onPick,
  onScratch,
  autoFocus,
  inline,
  ...props
}: {
  workspace: string
  /** Ids that are in the owner's list already: they are not offered again. */
  chosen?: string[]
  /** Whether what is picked is also assigned to something, which the wording says. */
  assigns: boolean
  /** An entry of the workspace: found, just added from a suggestion, or just created. */
  onPick: (technology: Technology) => void
  onScratch?: (name: string) => void
  autoFocus?: boolean
  /**
   * Whether the choices are part of what surrounds the search (a popover made for it) and
   * always shown, instead of lying over what follows while the search has the focus.
   */
  inline?: boolean
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const technologies = useTechnologies(workspace)
  const starters = useStarters(workspace)
  const { create, addStarter, refresh } = useTechnologyMutations(workspace)
  const [query, setQuery] = useState("")
  const [problem, setProblem] = useState("")
  // The choices show while the search box has the focus, typed in or not.
  const [focused, setOpen] = useState(Boolean(autoFocus))
  const open = focused || Boolean(inline)
  // How many of each part are shown; "Show more" raises it, another text starts again.
  const [shown, setShown] = useState({
    workspace: SECTION_SIZE,
    suggestions: SECTION_SIZE,
  })

  const all = technologies.data ?? []
  const found = searchSections(all, starters.data ?? [], query, chosen)
  const { text } = found
  const busy = create.isPending || addStarter.isPending

  const pick = (technology: Technology) => {
    setQuery("")
    setProblem("")
    setOpen(false)
    setShown({ workspace: SECTION_SIZE, suggestions: SECTION_SIZE })
    onPick(technology)
  }

  const add = (starter: Starter) => {
    if (busy) return
    setProblem("")
    addStarter.mutate(starter.key, {
      onSuccess: pick,
      onError: (error) =>
        setProblem(
          isApiError(error)
            ? `${starter.name} could not be added: ${error.message}`
            : `${starter.name} could not be added.`
        ),
    })
  }

  const scratch = () => {
    if (busy) return
    setProblem("")
    if (onScratch) {
      setQuery("")
      setOpen(false)
      return onScratch(text)
    }
    create.mutate(
      { name: text },
      {
        onSuccess: pick,
        onError: async (error) => {
          const theirs = await madeMeanwhile(error, text, () =>
            api.technologies(workspace).listAll()
          )
          if (theirs) {
            // The catalogue this search holds does not know it yet.
            void refresh()
            return pick(theirs)
          }
          setProblem(whyNotCreated(error))
        },
      }
    )
  }

  const more = (part: "workspace" | "suggestions", total: number) =>
    total > shown[part] ? (
      <CommandItem
        value={`more:${part}`}
        onSelect={() =>
          setShown({ ...shown, [part]: shown[part] + SECTION_SIZE * 2 })
        }
        className="text-xs text-muted-foreground"
      >
        Show more ({total - shown[part]} more)
      </CommandItem>
    ) : null

  const note = "px-3 py-2 text-xs text-muted-foreground"
  return (
    <div className="grid gap-2">
      {/* cmdk gives its input an id and a label of its own, so the field's name is handed to it. */}
      <Command
        shouldFilter={false}
        label="Technologies"
        // The choices lie over what follows, so the form does not move when they come and go.
        className={cn(
          "relative h-auto overflow-visible rounded-md",
          !inline && "border"
        )}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false)
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}
      >
        <CommandInput
          autoFocus={autoFocus}
          onClick={() => setOpen(true)}
          aria-invalid={props["aria-invalid"]}
          aria-describedby={props["aria-describedby"]}
          value={query}
          onValueChange={(next) => {
            setOpen(true)
            setQuery(next)
            setProblem("")
            setShown({ workspace: SECTION_SIZE, suggestions: SECTION_SIZE })
          }}
          placeholder="Search or create a technology…"
        />
        <CommandList
          // Opening below the last field of a pane, the choices would lie under its edge: the pane scrolls to them.
          ref={(list) => {
            if (list && open && !inline)
              list.scrollIntoView({ block: "nearest" })
          }}
          className={
            !open
              ? "hidden"
              : inline
                ? "mt-2 max-h-[min(24rem,55vh)] border-t pt-1"
                : "absolute top-full right-0 left-0 z-20 mt-1 max-h-80 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          }
        >
          {open ? (
            <>
              <CommandGroup heading="In this workspace">
                {found.workspace.slice(0, shown.workspace).map((technology) => {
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
                      onSelect={() => pick(technology)}
                    >
                      <TechnologyIcon
                        technology={technology}
                        className="size-7"
                      />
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
                    </CommandItem>
                  )
                })}
                {more("workspace", found.workspace.length)}
                {found.workspace.length === 0 ? (
                  <p className={note}>
                    {technologies.isPending
                      ? "Loading the catalogue…"
                      : technologies.isError
                        ? "The catalogue could not be loaded."
                        : all.length === 0
                          ? "No technologies in this workspace yet."
                          : !text
                            ? "Every technology of the workspace is in the list."
                            : found.taken.length > 0
                              ? `${found.taken.map((t) => t.name).join(", ")} ${found.taken.length === 1 ? "is" : "are"} already in the list.`
                              : "No matching workspace technologies."}
                  </p>
                ) : null}
                {found.ambiguous && found.workspace.length > 0 ? (
                  <p className={note}>
                    Several technologies are called “{text}”. Choose the one
                    that is meant.
                  </p>
                ) : null}
              </CommandGroup>

              {found.suggestions.length > 0 || starters.isError ? (
                <>
                  <CommandSeparator />
                  <CommandGroup heading="Suggested technologies">
                    <p className="px-3 pb-1 text-xs text-muted-foreground">
                      {assigns
                        ? "Add to your workspace and assign"
                        : "Add to your workspace"}
                    </p>
                    {starters.isError ? (
                      <p className={note}>Suggestions could not be loaded.</p>
                    ) : null}
                    {found.suggestions
                      .slice(0, shown.suggestions)
                      .map((starter) => (
                        <CommandItem
                          key={starter.key}
                          value={`starter:${starter.key}`}
                          disabled={busy}
                          onSelect={() => add(starter)}
                        >
                          <TechnologyIcon
                            technology={starter}
                            className="size-7"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {starter.name}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {labelIn(CATEGORIES, starter.category)}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-link">
                            <PlusIcon aria-hidden className="size-3" />
                            {addStarter.isPending &&
                            addStarter.variables === starter.key
                              ? "Adding…"
                              : "Add"}
                          </span>
                        </CommandItem>
                      ))}
                    {more("suggestions", found.suggestions.length)}
                  </CommandGroup>
                </>
              ) : null}

              {found.creatable && technologies.isSuccess ? (
                <>
                  <CommandSeparator />
                  <CommandItem
                    value={`create:${text}`}
                    disabled={busy}
                    onSelect={scratch}
                    className="mt-1 bg-primary/5"
                  >
                    <PlusIcon className="text-link" />
                    <span className="min-w-0 truncate font-medium text-link">
                      Create “{text}” from scratch
                    </span>
                  </CommandItem>
                </>
              ) : null}
            </>
          ) : null}
        </CommandList>
      </Command>
      {problem ? (
        <Alert variant="destructive">
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : technologies.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            The catalogue could not be loaded: {technologies.error.message}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
