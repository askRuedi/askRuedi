import type { ComponentType } from "react"
import type { LucideIcon } from "lucide-react"

/**
 * A module is one area of a workspace: Model today; Views, ADR and Technology later.
 * It has an entry in the rail, an address (/w/<workspace>/<id>) and fills the three panes
 * of the frame with its own things. Adding one means adding it to the list in `modules.ts`;
 * no other module changes.
 */
export type RuediModule = {
  /** Also the last part of its address. */
  id: string
  /** Its name in the rail. */
  label: string
  icon: LucideIcon
  /** Left pane: the module's things, to pick from. */
  List: ComponentType<PaneProps>
  /** Middle pane: the module's main area. */
  Main: ComponentType<PaneProps>
  /** Right pane: details of what is selected. */
  Details: ComponentType<PaneProps>
  /**
   * Whether the details pane has something to show at this address. Without it, always.
   * When it says no, the pane is left out and the main area takes its room.
   */
  hasDetails?: (search: URLSearchParams) => boolean
  /** Sections this module adds to the details of things, its own or another module's. */
  detailSections?: DetailSection[]
  /** What this module adds to the confirmation of deleting things, its own or another module's. */
  deletionNotes?: DeletionNote[]
  /**
   * Where this module shows one of its own things, named as for `DetailSection`: Model's
   * "element" and "relationship". Nothing for what is not its own. This is how a module
   * links to a thing of another without knowing its addresses.
   */
  hrefOf?: (
    workspace: string,
    subject: string,
    id: string
  ) => string | undefined
  /** Finds this module's things for the search in the top bar. */
  search?: (workspace: string, query: string) => Promise<SearchHit[]>
}

export type PaneProps = { workspace: string }

/**
 * Where a section is shown: below the thing's fields (the default), as a tab of its main
 * area, among the figures of its overview, among the actions of its heading, or as a note
 * under a change of what it sits inside.
 */
export type SectionPlace = "details" | "tab" | "metrics" | "actions" | "move"

export type DetailSection = {
  /** The kind of thing the section is about. The module that owns the thing names it: Model's is "element". */
  subject: string
  /** The heading of a section below the fields; the name of a tab. */
  title: string
  place?: SectionPlace
  Section: ComponentType<DetailSectionProps>
}

export type DetailSectionProps = { workspace: string; subjectId: string }

export type DeletionNote = {
  /** The kind of thing whose deletion is confirmed, named as for `DetailSection`. */
  subject: string
  /**
   * One more sentence of the confirmation, saying what this module loses; nothing when it
   * loses nothing. `subjectIds` are the thing and everything that is deleted with it.
   */
  Note: ComponentType<DeletionNoteProps>
}

export type DeletionNoteProps = { workspace: string; subjectIds: string[] }

export type SearchHit = {
  id: string
  label: string
  /** A few words saying what it is, for example "Person · external". */
  hint?: string
  /** Where selecting it leads. */
  to: string
}

export function modulePath(workspace: string, moduleId: string): string {
  return `/w/${encodeURIComponent(workspace)}/${moduleId}`
}

/** The sections every module contributes for one kind of thing in one place, in module order. */
export function sectionsFor(
  modules: RuediModule[],
  subject: string,
  place: SectionPlace = "details"
): { module: RuediModule; section: DetailSection }[] {
  return modules.flatMap((module) =>
    (module.detailSections ?? [])
      .filter(
        (section) =>
          section.subject === subject && (section.place ?? "details") === place
      )
      .map((section) => ({ module, section }))
  )
}
