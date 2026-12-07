import { Link } from "react-router-dom"
import { PlusIcon } from "lucide-react"

import type { Element, Model, Relationship } from "@/api/types"
import { buttonVariants } from "@/components/ui/button"
import { labelOf } from "./kinds"
import { useSelectionHref } from "./links"

/** An element's own relationships, out and in, each a link to that relationship. */
export function Relationships({
  model,
  element,
}: {
  model: Model
  element: Element
}) {
  const href = useSelectionHref()
  const outgoing = model.relationships.filter((r) => r.source === element.id)
  const incoming = model.relationships.filter((r) => r.target === element.id)
  return (
    <section className="grid gap-3 border-t pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Relationships
        </h3>
        <Link
          to={href({ newRelationshipFrom: element.id })}
          className={buttonVariants({ variant: "outline", size: "xs" })}
        >
          <PlusIcon />
          Add relationship
        </Link>
      </div>
      {outgoing.length + incoming.length === 0 ? (
        <p className="text-sm text-muted-foreground">No relationships yet.</p>
      ) : null}
      <Lines
        title="Outgoing"
        arrow="→"
        lines={outgoing}
        other={(r) => labelOf(model, r.target)}
      />
      <Lines
        title="Incoming"
        arrow="←"
        lines={incoming}
        other={(r) => labelOf(model, r.source)}
      />
    </section>
  )
}

function Lines({
  title,
  arrow,
  lines,
  other,
}: {
  title: string
  arrow: string
  lines: Relationship[]
  /** The name of the end that is not this element. */
  other: (relationship: Relationship) => string
}) {
  const href = useSelectionHref()
  if (lines.length === 0) return null
  return (
    <div>
      <h4 className="mb-1 text-xs text-muted-foreground">{title}</h4>
      <ul className="grid gap-1">
        {lines.map((line) => (
          <li key={line.id}>
            <Link
              to={href({ relationship: line.id })}
              className="flex gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted"
            >
              <span aria-hidden className="text-muted-foreground">
                {arrow}
              </span>
              <span className="min-w-0">
                <span className="font-medium break-words">{other(line)}</span>
                <span className="block text-xs break-words text-muted-foreground">
                  {line.description ?? "No description"}
                  {line.technology ? ` [${line.technology}]` : ""}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
