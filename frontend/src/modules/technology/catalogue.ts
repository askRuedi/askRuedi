import {
  BotIcon,
  BoxIcon,
  BracesIcon,
  CloudIcon,
  CodeIcon,
  CpuIcon,
  DatabaseIcon,
  GaugeIcon,
  GlobeIcon,
  HardDriveIcon,
  KeyIcon,
  LayersIcon,
  LockIcon,
  MailIcon,
  MessageSquareIcon,
  MonitorIcon,
  NetworkIcon,
  PackageIcon,
  PuzzleIcon,
  RadioIcon,
  ServerIcon,
  ShieldIcon,
  SmartphoneIcon,
  TerminalIcon,
  WorkflowIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"

import type { Technology } from "@/api/types"
import { modulePath } from "@/shell/module"

type Category = NonNullable<Technology["category"]>

/** The words for what the API names in snake case, in the order a list offers them. */
export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "language", label: "Language" },
  { value: "framework_library", label: "Framework / library" },
  { value: "platform_runtime", label: "Platform / runtime" },
  { value: "data_storage", label: "Data / storage" },
  { value: "protocol_integration", label: "Protocol / integration" },
  { value: "tool", label: "Tool" },
  { value: "other", label: "Other" },
]
export const LIFECYCLES: { value: Technology["lifecycle"]; label: string }[] = [
  { value: "unknown", label: "Unknown" },
  { value: "planned", label: "Planned" },
  { value: "active", label: "Active" },
  { value: "deprecated", label: "Deprecated" },
  { value: "retired", label: "Retired" },
]
export const RADARS: { value: Technology["radar"]; label: string }[] = [
  { value: "unclassified", label: "Unclassified" },
  { value: "adopt", label: "Adopt" },
  { value: "trial", label: "Trial" },
  { value: "assess", label: "Assess" },
  { value: "hold", label: "Hold" },
]

/**
 * The colours of a lifecycle or radar chip. The word is always in it: the colour only
 * helps the eye. What says nothing (unknown, unclassified) and what is over (retired) stay neutral.
 */
const GOOD =
  "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
const NEW =
  "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
const CARE =
  "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
const NEUTRAL = "text-muted-foreground"
export const CHIP: Record<string, string> = {
  active: GOOD,
  planned: NEW,
  deprecated: CARE,
  retired: NEUTRAL,
  unknown: NEUTRAL,
  adopt: GOOD,
  trial: NEW,
  assess: NEW,
  hold: CARE,
  unclassified: NEUTRAL,
}

export const labelIn = <V extends string>(
  list: { value: V; label: string }[],
  value: V | null | undefined
): string | undefined => list.find((entry) => entry.value === value)?.label

/**
 * The pictures a technology can have, by the names the API accepts. The API takes nothing
 * but one of these names, so no markup and no address of a caller's is ever drawn.
 */
export const ICONS: Record<string, LucideIcon> = {
  code: CodeIcon,
  braces: BracesIcon,
  terminal: TerminalIcon,
  package: PackageIcon,
  puzzle: PuzzleIcon,
  layers: LayersIcon,
  box: BoxIcon,
  server: ServerIcon,
  cpu: CpuIcon,
  cloud: CloudIcon,
  database: DatabaseIcon,
  hard_drive: HardDriveIcon,
  network: NetworkIcon,
  globe: GlobeIcon,
  radio: RadioIcon,
  mail: MailIcon,
  message: MessageSquareIcon,
  workflow: WorkflowIcon,
  shield: ShieldIcon,
  lock: LockIcon,
  key: KeyIcon,
  wrench: WrenchIcon,
  gauge: GaugeIcon,
  smartphone: SmartphoneIcon,
  monitor: MonitorIcon,
  bot: BotIcon,
}

/** The id of the module, and the last part of its address. */
export const TECHNOLOGIES = "technologies"

/** What other modules call a technology when they add sections to its details. */
export const TECHNOLOGY_SUBJECT = "technology"

/** Where a technology is shown in the catalogue, with its details open. */
export function technologyHref(workspace: string, id: string): string {
  return `${modulePath(workspace, TECHNOLOGIES)}?technology=${encodeURIComponent(id)}`
}

/**
 * The pages of the module. The bare address is the overview; an address that names no page
 * but something else (a technology, a filter) is the catalogue, so links to those keep working.
 */
export type Page = "overview" | "catalogue" | "radar" | "usage"
export function pageOf(search: URLSearchParams): Page {
  const page = search.get("page")
  if (page === "overview" || page === "radar" || page === "usage") return page
  return search.size === 0 ? "overview" : "catalogue"
}

/** An address inside the module: `{ page: "radar" }`, `{ radar: "unclassified" }` for the catalogue filtered. */
export function technologiesHref(
  workspace: string,
  params: Record<string, string> = {}
): string {
  const query = new URLSearchParams(params).toString()
  return `${modulePath(workspace, TECHNOLOGIES)}${query ? `?${query}` : ""}`
}

/** The tabs of a technology's own page. */
export const DETAIL_TABS = [
  { value: "overview", label: "Overview" },
  { value: "usage", label: "Usage" },
  { value: "related", label: "Related technologies" },
] as const
export type DetailTab = (typeof DETAIL_TABS)[number]["value"]

/** A technology's own page, reached from the catalogue. */
export const detailHref = (
  workspace: string,
  id: string,
  tab: DetailTab = "overview"
) => technologiesHref(workspace, { technology: id, tab })

/** A list of ticked ids after a tick on `id`: without it when it was in, with it at the end when not. */
export const toggled = (ids: string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]

/** The form in which the API compares names: "Kotlin", " kotlin " and "KOTLIN" are one. */
export const nameKey = (name: string): string =>
  name.trim().normalize("NFKC").toLowerCase()

/**
 * The names of an owner's technologies, in their order. The API sends them beside the ids,
 * as one text with commas between; a name has no comma, so the text splits back exactly.
 */
export function namesOf(owner: { technology?: string | null }): string[] {
  return owner.technology ? owner.technology.split(", ") : []
}

/**
 * A list of technologies cut to what a diagram or a table cell has room for: the first
 * `shown` in order, and how many more there are. `full` is every name, for a tooltip.
 */
export function shortList(
  names: string[],
  shown: number
): { text: string; more: number; full: string } {
  const more = Math.max(0, names.length - shown)
  const first = names.slice(0, shown).join(", ")
  return {
    text: more > 0 ? `${first} +${more}` : first,
    more,
    full: names.join(", "),
  }
}

/** The technologies any of the owners has, each once, by name: what a table offers to filter by. */
export function technologiesOf(
  owners: { technologies: string[]; technology?: string | null }[]
): { id: string; name: string }[] {
  const found = new Map<string, string>()
  for (const owner of owners) {
    const names = namesOf(owner)
    owner.technologies.forEach((id, at) => found.set(id, names[at] ?? id))
  }
  return [...found]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** How many technologies a card and a line show before "+N". */
export const SHOWN_ON_CARD = 3
export const SHOWN_ON_LINE = 2

/**
 * The technologies a search text finds: by name or by alias, wherever in it the text is.
 * Those whose name starts with the text come first.
 */
export function matching(technologies: Technology[], query: string) {
  const needle = nameKey(query)
  const found = technologies.filter((t) =>
    [t.name, ...t.aliases].some((name) => nameKey(name).includes(needle))
  )
  const starts = (t: Technology) => nameKey(t.name).startsWith(needle)
  return [...found.filter(starts), ...found.filter((t) => !starts(t))]
}

/** Those whose name or one of whose aliases is exactly the text. Several when an alias is shared. */
export function called(technologies: Technology[], name: string) {
  const key = nameKey(name)
  return technologies.filter((t) =>
    [t.name, ...t.aliases].some((n) => nameKey(n) === key)
  )
}
