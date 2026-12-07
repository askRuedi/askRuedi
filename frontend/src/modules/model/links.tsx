import { createContext, useContext } from "react"

/** What a link in one of Model's forms can select. */
export type SelectionTarget =
  | { element: string }
  | { relationship: string }
  | { newRelationshipFrom: string }

/** Model's own address for a selection: the part after the `?` of its page. */
export function modelHref(target: SelectionTarget): string {
  if ("element" in target) return `?element=${target.element}`
  if ("relationship" in target) return `?relationship=${target.relationship}`
  return `?new=relationship&source=${target.newRelationshipFrom}`
}

/**
 * How a link to a selection is written. Model's own address by default; a host that shows
 * Model's forms elsewhere provides its own.
 */
export const SelectionLinks =
  createContext<(target: SelectionTarget) => string>(modelHref)

export function useSelectionHref(): (target: SelectionTarget) => string {
  return useContext(SelectionLinks)
}
