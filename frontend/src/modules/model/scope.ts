import type { Element, Kind, Model, Relationship } from "@/api/types"
import { ancestorsOf, descendantsOf } from "./choices"
import { containerTypeInfo, kindInfo, KINDS, type KindInfo } from "./kinds"

/**
 * What the middle pane shows of a scope, worked out from the one model every pane reads.
 * Pure: nothing here stores or fetches, so the tables of any workspace can use it.
 */

/** The kinds an element of this kind can hold; none for a leaf such as a person or a component. */
export function childKindsOf(kind: Kind): KindInfo[] {
  return KINDS.filter((info) => info.parentKinds.includes(kind))
}

/** What sits directly inside an element, in the model's order (by name). */
export function childrenOf(model: Model, id: string): Element[] {
  return model.elements.filter((e) => e.parent === id)
}

/** What an element is beyond its C4 kind, where it says: a container's type. Else its kind. */
export function typeLabelOf(element: Element): string {
  return (
    containerTypeInfo(element.containerType)?.label ??
    kindInfo(element.kind)?.singular ??
    element.kind
  )
}

/** How many relationships start or end at each element. */
export function linkCounts(model: Model): Map<string, number> {
  const counts = new Map<string, number>()
  for (const r of model.relationships) {
    for (const end of [r.source, r.target]) {
      counts.set(end, (counts.get(end) ?? 0) + 1)
    }
  }
  return counts
}

/** The elements above one, from the top down to its parent. */
export function pathTo(model: Model, id: string): Element[] {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  return [...ancestorsOf(model, id)]
    .reverse()
    .flatMap((ancestor) => byId.get(ancestor) ?? [])
}

/** The names more than one element goes by: such an element is told apart by where it sits. */
export function sharedNames(model: Model): Set<string> {
  const seen = new Set<string>()
  const shared = new Set<string>()
  for (const { name } of model.elements) {
    if (seen.has(name)) shared.add(name)
    seen.add(name)
  }
  return shared
}

export type SortKey = "name" | "technology"
export type Sort = { key: SortKey; descending: boolean }

/** The rows of an element table: those matching the search and the type, in the asked order. */
export function elementRows(
  elements: Element[],
  query: string,
  type: string,
  sort: Sort | null
): Element[] {
  const needle = query.trim().toLowerCase()
  const rows = elements.filter(
    (e) =>
      (type === "" || typeLabelOf(e) === type) &&
      [e.name, e.technology, typeLabelOf(e)].some((text) =>
        text?.toLowerCase().includes(needle)
      )
  )
  if (!sort) return rows
  const sorted = rows.toSorted((a, b) =>
    (a[sort.key] ?? "").localeCompare(b[sort.key] ?? "")
  )
  return sort.descending ? sorted.reverse() : sorted
}

/** Where a relationship stands to a scope: into it, out of it, or between two things inside it. */
export type Direction = "incoming" | "outgoing" | "internal"
export type RelationshipRow = {
  relationship: Relationship
  direction: Direction
}

/**
 * The relationships of a scope: those that start or end at the element itself, or, with its
 * descendants, at anything inside it as well. Each relationship appears once, also when both
 * its ends are inside.
 */
export function relationshipsOf(
  model: Model,
  scopeId: string,
  withDescendants: boolean
): RelationshipRow[] {
  const members = withDescendants ? descendantsOf(model, scopeId) : new Set()
  members.add(scopeId)
  return model.relationships.flatMap((relationship) => {
    const from = members.has(relationship.source)
    const to = members.has(relationship.target)
    if (!from && !to) return []
    const direction: Direction =
      from && to ? "internal" : from ? "outgoing" : "incoming"
    return [{ relationship, direction }]
  })
}

/** The relationship rows matching a search over both ends and the label, a direction and a technology. */
export function relationshipRows(
  rows: RelationshipRow[],
  nameOf: (id: string) => string,
  query: string,
  direction: Direction | "",
  technology: string
): RelationshipRow[] {
  const needle = query.trim().toLowerCase()
  return rows.filter(
    ({ relationship: r, direction: d }) =>
      (direction === "" || d === direction) &&
      (technology === "" || r.technology === technology) &&
      [nameOf(r.source), nameOf(r.target), r.description, r.technology].some(
        (text) => text?.toLowerCase().includes(needle)
      )
  )
}

/** The direct children by type, most first: what a container breakdown draws. */
export function breakdownOf(children: Element[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const child of children) {
    // A container that does not say what it is counts as such, not as a guess.
    const label =
      child.kind === "container" && !child.containerType
        ? "Not specified"
        : typeLabelOf(child)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}
