import type { Technology, TechnologyOwner } from "@/api/types"
import { CATEGORIES, nameKey } from "./catalogue"

/**
 * Everything the overview, the radar and the usage analysis show is counted here, from two
 * things the API sends: the catalogue, and every element and relationship with the
 * technologies it has directly. Nothing is rolled up to parents, read from descriptions or
 * typed in by hand.
 */
export type Owner = TechnologyOwner
export type System = Owner["systems"][number]

const byName = (a: { name: string }, b: { name: string }) =>
  nameKey(a.name).localeCompare(nameKey(b.name))

/** How many elements and relationships have it: each owner once. */
export const usesOf = (t: Technology) => t.elements + t.relationships

/** The owners that have the technology, elements and relationships apart. */
export function ownersOf(owners: Owner[], technology: string) {
  const having = owners.filter((o) => o.technologies.includes(technology))
  return {
    elements: having.filter((o) => o.type === "element"),
    relationships: having.filter((o) => o.type === "relationship"),
  }
}

/** Where in its owner's list a technology stands, counted from 1. */
export const positionIn = (owner: Owner, technology: string) =>
  owner.technologies.indexOf(technology) + 1

/**
 * The software systems a technology touches, each once, with how many of its elements and
 * of the relationships that end in it have the technology. A relationship between two
 * systems counts in both, so these figures do not add up to the technology's total.
 */
export function systemsOf(owners: Owner[], technology: string) {
  const found = new Map<
    string,
    { system: System; elements: number; relationships: number }
  >()
  for (const owner of owners) {
    if (!owner.technologies.includes(technology)) continue
    for (const system of owner.systems) {
      const entry = found.get(system.id) ?? {
        system,
        elements: 0,
        relationships: 0,
      }
      entry[owner.type === "element" ? "elements" : "relationships"] += 1
      found.set(system.id, entry)
    }
  }
  return [...found.values()].sort((a, b) => byName(a.system, b.system))
}

/** Every software system any owner belongs to, by name. */
export function systemsIn(owners: Owner[]): System[] {
  const found = new Map(
    owners.flatMap((o) => o.systems).map((s) => [s.id, s] as const)
  )
  return [...found.values()].sort(byName)
}

/**
 * The technologies assigned together with one: on how many owners both stand. It says that
 * they are used side by side, not that one needs the other.
 */
export function relatedTo(
  owners: Owner[],
  technology: string
): { id: string; shared: number }[] {
  const shared = new Map<string, number>()
  for (const owner of owners) {
    if (!owner.technologies.includes(technology)) continue
    for (const other of owner.technologies) {
      if (other !== technology) shared.set(other, (shared.get(other) ?? 0) + 1)
    }
  }
  return [...shared]
    .map(([id, count]) => ({ id, shared: count }))
    .sort((a, b) => b.shared - a.shared || a.id.localeCompare(b.id))
}

/** Every two technologies that stand on one owner together, with on how many owners. */
export function pairs(
  owners: Owner[]
): { a: string; b: string; shared: number }[] {
  const found = new Map<string, { a: string; b: string; shared: number }>()
  for (const owner of owners) {
    const ids = [...owner.technologies].sort((a, b) => a.localeCompare(b))
    ids.forEach((a, at) => {
      for (const b of ids.slice(at + 1)) {
        const key = `${a} ${b}`
        const pair = found.get(key) ?? { a, b, shared: 0 }
        pair.shared += 1
        found.set(key, pair)
      }
    })
  }
  return [...found.values()].sort(
    (x, y) =>
      y.shared - x.shared || `${x.a} ${x.b}`.localeCompare(`${y.a} ${y.b}`)
  )
}

/** The figures of the overview. Unused is no fault: a technology may be planned. */
export function portfolio(technologies: Technology[]) {
  const used = technologies.filter((t) => usesOf(t) > 0)
  const count = (value: Technology["category"]) =>
    technologies.filter((t) => (t.category ?? null) === value).length
  return {
    total: technologies.length,
    inUse: used.length,
    unused: technologies.filter((t) => usesOf(t) === 0),
    unclassified: technologies.filter((t) => t.radar === "unclassified"),
    /** Deprecated or retired, and still assigned. */
    ending: used.filter(
      (t) => t.lifecycle === "deprecated" || t.lifecycle === "retired"
    ),
    elementAssignments: technologies.reduce((sum, t) => sum + t.elements, 0),
    relationshipAssignments: technologies.reduce(
      (sum, t) => sum + t.relationships,
      0
    ),
    categories: [
      ...CATEGORIES.map((c) => ({ ...c, count: count(c.value) })),
      { value: null, label: "No category", count: count(null) },
    ].filter((c) => c.count > 0),
    mostUsed: [...used]
      .sort((a, b) => usesOf(b) - usesOf(a) || byName(a, b))
      .slice(0, 6),
  }
}

/* ---- The radar ---- */

/** The rings from the centre outwards. Unclassified is on none of them. */
export const RINGS = ["adopt", "trial", "assess", "hold"] as const
export type Ring = (typeof RINGS)[number]

/**
 * The four sectors, and which categories each holds. A technology of the category Other,
 * or of none, is in the last one, which says so in its name.
 */
export const SECTORS: {
  id: string
  label: string
  categories: Technology["category"][]
}[] = [
  {
    id: "languages",
    label: "Languages & frameworks",
    categories: ["language", "framework_library"],
  },
  { id: "data", label: "Data & storage", categories: ["data_storage"] },
  {
    id: "platforms",
    label: "Platforms & operations",
    categories: ["platform_runtime", "tool"],
  },
  {
    id: "integration",
    label: "Integration & other",
    categories: ["protocol_integration", "other", null],
  },
]

export const sectorOf = (t: Technology) =>
  SECTORS.findIndex((s) => s.categories.includes(t.category ?? null))

/**
 * What the radar is given: one entry per technology that has a recommendation, with its
 * ring (0 is Adopt, the innermost) and its sector (an index into `SECTORS`). A technology
 * without a recommendation is not among them: it is on no ring.
 */
export function radarEntries(technologies: Technology[]) {
  return technologies
    .filter((t) => t.radar !== "unclassified")
    .sort(byName)
    .map((technology) => ({
      technology,
      ring: RINGS.indexOf(technology.radar as Ring),
      sector: sectorOf(technology),
    }))
}

/* ---- The usage matrix ---- */

export type MatrixFilter = {
  type: "element" | "relationship"
  system: string
  kind: string
  category: string
  lifecycle: string
  radar: string
  query: string
  /** The technologies chosen as columns; null leaves the choice to `matrix`. */
  columns: string[] | null
}

export const NO_MATRIX_FILTER: MatrixFilter = {
  type: "element",
  system: "",
  kind: "",
  category: "",
  lifecycle: "",
  radar: "",
  query: "",
  columns: null,
}

/** How many columns the matrix shows when none are chosen. */
export const DEFAULT_COLUMNS = 8

/**
 * The usage matrix: owners as rows, technologies as columns. The rows are the owners the
 * filters keep, also those without any technology. The columns are the chosen ones, or
 * else the technologies most assigned among those rows. `groups` are the rows by software
 * system: a relationship between two systems is in both groups, so the groups' sums can
 * be more than `total`, which counts every assignment once.
 */
export function matrix(
  owners: Owner[],
  technologies: Technology[],
  filter: MatrixFilter
) {
  const known = new Map(technologies.map((t) => [t.id, t]))
  // What the category, lifecycle and radar filters leave of the catalogue.
  const offered = technologies.filter(
    (t) =>
      (filter.category === "" || t.category === filter.category) &&
      (filter.lifecycle === "" || t.lifecycle === filter.lifecycle) &&
      (filter.radar === "" || t.radar === filter.radar)
  )
  const needle = nameKey(filter.query)
  const rows = owners.filter(
    (o) =>
      o.type === filter.type &&
      (filter.system === "" || o.systems.some((s) => s.id === filter.system)) &&
      (filter.kind === "" || o.kind === filter.kind) &&
      (needle === "" ||
        [
          o.name,
          o.path ?? "",
          ...o.technologies.map((id) => known.get(id)?.name ?? ""),
        ].some((text) => nameKey(text).includes(needle)))
  )
  const uses = new Map<string, number>()
  for (const row of rows) {
    for (const id of row.technologies) uses.set(id, (uses.get(id) ?? 0) + 1)
  }
  const assigned = offered
    .filter((t) => uses.has(t.id))
    .sort((a, b) => uses.get(b.id)! - uses.get(a.id)! || byName(a, b))
  const columns = filter.columns
    ? offered.filter((t) => filter.columns!.includes(t.id))
    : assigned.slice(0, DEFAULT_COLUMNS)
  const shown = new Set(columns.map((t) => t.id))
  const rowTotal = (o: Owner) =>
    o.technologies.filter((id) => shown.has(id)).length

  const groups = new Map<string, { system: System | null; rows: Owner[] }>()
  for (const row of rows) {
    const systems: (System | null)[] =
      filter.system !== ""
        ? row.systems.filter((s) => s.id === filter.system)
        : row.systems.length > 0
          ? row.systems
          : [null]
    for (const system of systems) {
      const key = system?.id ?? ""
      const group = groups.get(key) ?? { system, rows: [] }
      group.rows.push(row)
      groups.set(key, group)
    }
  }
  return {
    rows,
    groups: [...groups.values()].sort((a, b) =>
      a.system && b.system ? byName(a.system, b.system) : a.system ? -1 : 1
    ),
    /** Rows that stand in more than one group. */
    shared: rows.filter((o) => filter.system === "" && o.systems.length > 1)
      .length,
    columns,
    /** The technologies that can be columns under the filters. */
    offered,
    rowTotal,
    columnTotal: (id: string) => uses.get(id) ?? 0,
    /** Every assignment in view, once. */
    total: rows.reduce((sum, row) => sum + rowTotal(row), 0),
  }
}

/** Every direct assignment of the owners, one line each: the detailed list beside the matrix. */
export function assignments(rows: Owner[], columns: Technology[]) {
  const shown = new Map(columns.map((t) => [t.id, t]))
  return rows.flatMap((owner) =>
    owner.technologies
      .filter((id) => shown.has(id))
      .map((id) => ({
        owner,
        technology: shown.get(id)!,
        position: positionIn(owner, id),
      }))
  )
}

/** "software_system" as people read it. */
export const kindLabel = (kind: string) =>
  kind.charAt(0).toUpperCase() + kind.slice(1).replaceAll("_", " ")
