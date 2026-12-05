import { Link } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { ElementGroup } from "./Explorer"
import { internalFirst } from "./kinds"

/** The middle pane: the model as cards, by kind, internal before external. Stores nothing. */
export function Overview({
  groups,
  selectedId,
}: {
  groups: ElementGroup[]
  selectedId: string | null
}) {
  return (
    <div className="h-full overflow-y-auto bg-muted/30 p-6">
      {groups.map(({ info, elements, loading }) => (
        <section key={info.kind} className="mb-8">
          <h2 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {info.plural}
          </h2>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : elements.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              None yet. Add one from the list on the left.
            </p>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
              {internalFirst(elements).map((element) => (
                <li key={element.id}>
                  <Link
                    to={`?element=${element.id}`}
                    aria-current={
                      element.id === selectedId ? "true" : undefined
                    }
                    className={cn(
                      "flex h-full min-h-24 flex-col gap-2 rounded-lg border bg-card p-3 text-sm shadow-xs transition-colors hover:border-foreground/30",
                      element.location === "external" && "border-dashed",
                      element.id === selectedId &&
                        "border-solid border-primary ring-2 ring-primary/20 hover:border-primary"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <info.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 font-medium break-words">
                        {element.name}
                      </span>
                    </div>
                    {element.description ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {element.description}
                      </p>
                    ) : null}
                    <Badge
                      variant={
                        element.location === "internal"
                          ? "secondary"
                          : "outline"
                      }
                      className="mt-auto"
                    >
                      {element.location}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}
