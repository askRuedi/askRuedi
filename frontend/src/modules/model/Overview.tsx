import { Link } from "react-router-dom"

import type { Element, Kind, Model } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { internalFirst, kindInfo } from "./kinds"

/** The groups of cards, named as the tree names its sections. */
const SECTIONS: { title: string; kind: Kind; keep: (e: Element) => boolean }[] =
  [
    { title: "People", kind: "person", keep: () => true },
    {
      title: "Internal systems",
      kind: "software_system",
      keep: (e) => e.location !== "external",
    },
    {
      title: "External systems",
      kind: "software_system",
      keep: (e) => e.location === "external",
    },
  ]

/**
 * The middle pane: people, internal systems and external systems as cards. People are
 * internal before external. It stores nothing. What is inside a system is in the tree.
 */
export function Overview({
  model,
  loading,
  selectedId,
}: {
  model: Model | undefined
  loading: boolean
  selectedId: string | null
}) {
  return (
    <div className="h-full overflow-y-auto bg-muted/30 p-6">
      {SECTIONS.map(({ title, kind, keep }) => {
        const info = kindInfo(kind)!
        const elements = (model?.elements ?? []).filter(
          (e) => e.kind === kind && keep(e)
        )
        return (
          <section key={title} className="mb-8">
            <h2 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {title}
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
        )
      })}
    </div>
  )
}
