import { Link } from "react-router-dom"

import type { Model, ViewLine } from "@/api/types"
import { useSelectionHref } from "../model/links"

/**
 * A line that stands for several relationships: its two ends, and each relationship it
 * stands for as a link that opens that relationship's form.
 */
export function DerivedLine({ model, line }: { model: Model; line: ViewLine }) {
  const href = useSelectionHref()
  const name = (id: string) =>
    model.elements.find((e) => e.id === id)?.name ?? "Unknown element"
  // A relationship the model does not have yet (it is being loaded) is left out.
  const known = line.relationships.flatMap((id) => {
    const found = model.relationships.find((r) => r.id === id)
    return found ? [found] : []
  })
  const count = line.relationships.length
  return (
    <div className="grid content-start gap-3 p-4">
      <h2 className="text-sm font-semibold break-words">
        {`${name(line.source)} → ${name(line.target)}`}
      </h2>
      <p className="text-sm text-muted-foreground">
        {`This line stands for ${count} ${count === 1 ? "relationship" : "relationships"}.`}
      </p>
      <ul className="grid gap-1">
        {known.map((relationship) => (
          <li key={relationship.id}>
            <Link
              to={href({ relationship: relationship.id })}
              className="block rounded-md px-2 py-1 text-sm break-words hover:bg-muted"
            >
              {`${name(relationship.source)} → ${name(relationship.target)} · ${relationship.description ?? "No description"}`}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
