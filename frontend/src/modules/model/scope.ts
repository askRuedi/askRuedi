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

/** A column to order by, and which way. */
export type Sort<K extends string = string> = { key: K; descending: boolean }

/** The rows in the asked order, by a text of each; without an order, as they came. */
function sorted<T>(
  rows: T[],
  sort: Sort | null,
  textOf: (row: T, key: string) => string | null | undefined
): T[] {
  if (!sort) return rows
  const ordered = rows.toSorted((a, b) =>
    (textOf(a, sort.key) ?? "").localeCompare(textOf(b, sort.key) ?? "")
  )
  return sort.descending ? ordered.reverse() : ordered
}

export type ElementSortKey = "name" | "kind" | "parent" | "technology"

/** What an element table narrows its rows by; an empty text narrows by nothing. */
export type ElementFilter = {
  query: string
  /** A type as `typeLabelOf` says it. */
  type: string
  kind: string
  /** The id of the element the rows sit directly inside. */
  parent: string
  external: "" | "internal" | "external"
  technology: string
}
export const NO_ELEMENT_FILTER: ElementFilter = {
  query: "",
  type: "",
  kind: "",
  parent: "",
  external: "",
  technology: "",
}

/**
 * The rows of an element table: those matching the search and every filter, in the asked
 * order. The search goes over name, description, technology, kind and type, and over where
 * the element sits when `parentPathOf` says it.
 */
export function elementRows(
  elements: Element[],
  filter: ElementFilter,
  sort: Sort<ElementSortKey> | null,
  parentPathOf: (element: Element) => string = () => ""
): Element[] {
  const needle = filter.query.trim().toLowerCase()
  const kindOf = (e: Element) => kindInfo(e.kind)?.singular ?? e.kind
  const rows = elements.filter(
    (e) =>
      (filter.type === "" || typeLabelOf(e) === filter.type) &&
      (filter.kind === "" || e.kind === filter.kind) &&
      (filter.parent === "" || e.parent === filter.parent) &&
      (filter.external === "" ||
        e.external === (filter.external === "external")) &&
      (filter.technology === "" || e.technology === filter.technology) &&
      [
        e.name,
        e.description,
        e.technology,
        kindOf(e),
        typeLabelOf(e),
        parentPathOf(e),
      ].some((text) => text?.toLowerCase().includes(needle))
  )
  return sorted(rows, sort, (e, key) =>
    key === "kind"
      ? kindOf(e)
      : key === "parent"
        ? parentPathOf(e)
        : e[key as "name" | "technology"]
  )
}

/** Where a relationship stands to a scope: into it, out of it, or between two things inside it. */
export type Direction = "incoming" | "outgoing" | "internal"
export type RelationshipRow = {
  relationship: Relationship
  /** Left out in a list that is about no scope. */
  direction?: Direction
}

export type RelationshipSortKey =
  "source" | "target" | "description" | "technology"

/** What a relationship table narrows its rows by; an empty text narrows by nothing. */
export type RelationshipFilter = {
  query: string
  direction: Direction | ""
  /** The id of an element: the relationships that start at it or at anything inside it. */
  source: string
  /** The id of an element: the relationships that end at it or at anything inside it. */
  target: string
  technology: string
}
export const NO_RELATIONSHIP_FILTER: RelationshipFilter = {
  query: "",
  direction: "",
  source: "",
  target: "",
  technology: "",
}

/** Every relationship of the workspace, each once, as the rows of a table about no scope. */
export function allRelationships(model: Model): RelationshipRow[] {
  return model.relationships.map((relationship) => ({ relationship }))
}

/** The people, software systems, containers and components: what C4 calls the static model. */
export function staticElements(model: Model): Element[] {
  return model.elements.filter((e) => !kindInfo(e.kind)?.deployment)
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

/**
 * The relationship rows matching a search over both ends and the label, and every filter,
 * in the asked order. An end is found by its full path, so by what it sits inside as well.
 */
export function relationshipRows(
  model: Model,
  rows: RelationshipRow[],
  pathOf: (id: string) => string,
  filter: RelationshipFilter,
  sort: Sort<RelationshipSortKey> | null = null
): RelationshipRow[] {
  const needle = filter.query.trim().toLowerCase()
  const within = (id: string) =>
    id === "" ? null : descendantsOf(model, id).add(id)
  const sources = within(filter.source)
  const targets = within(filter.target)
  const kept = rows.filter(
    ({ relationship: r, direction: d }) =>
      (filter.direction === "" || d === filter.direction) &&
      (!sources || sources.has(r.source)) &&
      (!targets || targets.has(r.target)) &&
      (filter.technology === "" || r.technology === filter.technology) &&
      [pathOf(r.source), pathOf(r.target), r.description, r.technology].some(
        (text) => text?.toLowerCase().includes(needle)
      )
  )
  return sorted(kept, sort, ({ relationship: r }, key) =>
    key === "source" || key === "target"
      ? pathOf(r[key])
      : r[key as "description" | "technology"]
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
