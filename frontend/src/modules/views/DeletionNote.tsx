import type { View } from "@/api/types"
import type { DeletionNote, DeletionNoteProps } from "@/shell/module"
import { ELEMENT_SUBJECT } from "../model/kinds"
import { useViewList } from "./queries"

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

/** Says how many views go with an element; nothing while the views load or when none does. */
function ViewsDeletionNote({ workspace, subjectIds }: DeletionNoteProps) {
  const views = useViewList(workspace)
  const note = views.data ? deletedViewsNote(views.data, subjectIds) : null
  return note ? <span>{note}</span> : null
}

export const viewsDeletionNote: DeletionNote = {
  subject: ELEMENT_SUBJECT,
  Note: ViewsDeletionNote,
}
