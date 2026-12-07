import { Fragment } from "react"

import { useModules } from "./ModulesContext"

/**
 * What the other modules lose when one thing is deleted, as sentences for the confirmation:
 * the views that go with an element, say. Each note belongs to the module that owns the data
 * and says nothing when it loses nothing. With no contributing module this renders nothing.
 */
export function DeletionNotes({
  workspace,
  subject,
  subjectIds,
}: {
  workspace: string
  subject: string
  /** The thing and everything that is deleted with it. */
  subjectIds: string[]
}) {
  return useModules().flatMap((module) =>
    (module.deletionNotes ?? [])
      .filter((note) => note.subject === subject)
      .map((note) => (
        <Fragment key={module.id}>
          <note.Note workspace={workspace} subjectIds={subjectIds} />{" "}
        </Fragment>
      ))
  )
}
