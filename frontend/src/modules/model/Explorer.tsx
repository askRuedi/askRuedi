import { useState } from "react"
import { Link } from "react-router-dom"
import { PlusIcon } from "lucide-react"

import type { Element } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { KindInfo } from "./kinds"

export type ElementGroup = {
  info: KindInfo
  elements: Element[]
  loading: boolean
}

/** The left pane: every element of the workspace by kind, with a filter and a button to add. */
export function Explorer({
  groups,
  selectedId,
  onAdd,
}: {
  groups: ElementGroup[]
  selectedId: string | null
  onAdd: (info: KindInfo) => void
}) {
  const [filter, setFilter] = useState("")
  const needle = filter.trim().toLowerCase()

  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-2">
        <Input
          type="search"
          aria-label="Filter elements"
          placeholder="Filter…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      <nav aria-label="Elements" className="min-h-0 flex-1 overflow-y-auto p-2">
        {groups.map(({ info, elements, loading }) => {
          const shown = needle
            ? elements.filter((e) => e.name.toLowerCase().includes(needle))
            : elements
          return (
            <section key={info.kind} className="mb-4">
              <div className="flex items-center justify-between pr-1 pl-2">
                <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {info.plural}
                </h2>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Add ${info.singular.toLowerCase()}`}
                  onClick={() => onAdd(info)}
                >
                  <PlusIcon />
                </Button>
              </div>
              <ul className="mt-1">
                {shown.map((element) => (
                  <li key={element.id}>
                    <Link
                      to={`?element=${element.id}`}
                      aria-current={
                        element.id === selectedId ? "true" : undefined
                      }
                      className={cn(
                        "flex h-8 items-center gap-2 rounded-md px-2 text-sm hover:bg-muted",
                        element.id === selectedId && "bg-muted font-medium"
                      )}
                    >
                      <info.icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {element.name}
                      </span>
                      {element.location === "external" ? (
                        <span
                          title="External"
                          className="shrink-0 rounded-sm border px-1 text-[0.625rem] leading-4 font-medium tracking-wide text-muted-foreground uppercase"
                        >
                          ext
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
              {loading ? (
                <p className="px-2 py-1 text-sm text-muted-foreground">
                  Loading…
                </p>
              ) : shown.length === 0 ? (
                <p className="px-2 py-1 text-sm text-muted-foreground">
                  {needle ? "No match" : "None yet"}
                </p>
              ) : null}
            </section>
          )
        })}
      </nav>
    </div>
  )
}
