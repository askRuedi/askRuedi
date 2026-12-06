import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"

import { Input } from "@/components/ui/input"
import { useModules } from "./ModulesContext"

const MIN_LENGTH = 2

/** Search across every module of the workspace. A result opens in the module it belongs to. */
export function Search({ workspace }: { workspace: string }) {
  const modules = useModules()
  const [text, setText] = useState("")
  const [open, setOpen] = useState(false)
  const query = useSettled(text.trim(), 200)
  const searching = query.length >= MIN_LENGTH

  const results = useQuery({
    queryKey: ["search", workspace, query],
    enabled: searching,
    staleTime: 10_000,
    queryFn: () =>
      Promise.all(
        modules
          .filter((module) => module.search)
          .map(async (module) => ({
            module,
            hits: await module.search!(workspace, query),
          }))
      ),
  })
  const groups = (results.data ?? []).filter((group) => group.hits.length > 0)

  const close = () => {
    setOpen(false)
    setText("")
  }

  return (
    <div
      className="relative w-64"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <Input
        type="search"
        aria-label="Search this workspace"
        placeholder="Search…"
        className="h-8"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false)
        }}
      />
      {open && searching ? (
        <div
          role="region"
          aria-label="Search results"
          className="absolute top-full left-0 z-50 mt-1 max-h-96 w-96 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {results.isPending ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">
              Searching…
            </p>
          ) : results.isError ? (
            <p className="px-2 py-1.5 text-sm text-destructive">
              The search failed: {results.error.message}
            </p>
          ) : groups.length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">
              Nothing in this workspace matches "{query}".
            </p>
          ) : (
            groups.map(({ module, hits }) => (
              <section key={module.id} aria-label={module.label}>
                <h3 className="px-2 pt-1.5 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {module.label}
                </h3>
                <ul>
                  {hits.map((hit) => (
                    <li key={hit.id}>
                      <Link
                        to={hit.to}
                        onClick={close}
                        className="flex items-baseline gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <span className="min-w-0 truncate font-medium">
                          {hit.label}
                        </span>
                        {hit.hint ? (
                          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                            {hit.hint}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}

/** `value`, once it has stopped changing for `delay` milliseconds. */
function useSettled(value: string, delay: number): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return settled
}
