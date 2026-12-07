import { Link } from "react-router-dom"

import type { Element, Kind, Model } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { internalFirst, kindInfo } from "./kinds"
import { TONE, toneOf } from "./tone"

/** The groups of cards, named as the tree names its sections. */
const SECTIONS: { title: string; kind: Kind; keep: (e: Element) => boolean }[] =
  [
    { title: "People", kind: "person", keep: () => true },
    {
      title: "Internal systems",
      kind: "software_system",
      keep: (e) => !e.external,
    },
    {
      title: "External systems",
      kind: "software_system",
      keep: (e) => e.external === true,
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
                {internalFirst(elements).map((element) => {
                  const tone = TONE[toneOf(model!, element)]
                  return (
                    <li key={element.id}>
                      <Link
                        to={`?element=${element.id}`}
                        aria-current={
                          element.id === selectedId ? "true" : undefined
                        }
                        className={cn(
                          "relative flex h-full min-h-24 flex-col gap-2 overflow-hidden rounded-lg border bg-card p-3 text-sm shadow-xs transition-colors hover:border-foreground/30",
                          element.external === true && "border-dashed",
                          element.id === selectedId &&
                            "border-solid border-foreground ring-2 ring-foreground/20 hover:border-foreground"
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "absolute inset-y-0 left-0 w-1",
                            tone.stripe
                          )}
                        />
                        <div className="flex items-start gap-2">
                          <info.icon
                            className={cn("mt-0.5 size-4 shrink-0", tone.text)}
                          />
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
                          variant={!element.external ? "secondary" : "outline"}
                          className="mt-auto"
                        >
                          {element.external ? "external" : "internal"}
                        </Badge>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
