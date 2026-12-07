import type { View } from "@/api/types"
import type { DeletionNote, DeletionNoteProps } from "@/shell/module"
import { ELEMENT_SUBJECT } from "../model/kinds"
import { useQueries } from "@tanstack/react-query"

import { strippedViewsNote } from "./ofElement"
import { useViewList, viewsOfQuery } from "./queries"

/**
 * The sentence for the views that go when elements are deleted: the ones scoped to any of
 * them. Null when none goes.
 */
export function deletedViewsNote(
  views: View[],
  subjectIds: string[]
): string | null {
  const going = new Set(subjectIds)
  const count = views.filter(
    (v) => v.scope !== null && going.has(v.scope)
  ).length
  if (count === 0) return null
  return `This also deletes ${count} ${count === 1 ? "view" : "views"}.`
}

/**
 * Says how many views go with an element, and how many others lose what they show of it;
 * nothing while the views load or when none is touched.
 */
function ViewsDeletionNote({ workspace, subjectIds }: DeletionNoteProps) {
  const views = useViewList(workspace)
  // The views of every element that goes: the database takes those elements off them.
  const showing = useQueries({
    queries: subjectIds.map((id) => viewsOfQuery(workspace, id)),
  })
  const note = views.data ? deletedViewsNote(views.data, subjectIds) : null
  const stripped = showing.every((query) => query.data)
    ? strippedViewsNote(
        showing.flatMap((query) => query.data ?? []),
        subjectIds
      )
    : null
  return note || stripped ? (
    <span>{[note, stripped].filter(Boolean).join(" ")}</span>
  ) : null
}

export const viewsDeletionNote: DeletionNote = {
  subject: ELEMENT_SUBJECT,
  Note: ViewsDeletionNote,
}
