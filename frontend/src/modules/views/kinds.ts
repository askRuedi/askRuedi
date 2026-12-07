import type { Kind, Model, ViewKind } from "@/api/types"
import { labelsOf } from "../model/choices"

/**
 * The four kinds of view, in the order the list shows them. `scopeKind` is the kind of
 * element a view of this kind is about; a landscape is about nothing.
 */
export const VIEW_KINDS: {
  kind: ViewKind
  /** The heading of the kind's section in the list. */
  section: string
  /** Its entry in the + menu. */
  menu: string
  scopeKind: Kind | null
}[] = [
  {
    kind: "system_landscape",
    section: "System landscape",
    menu: "System landscape",
    scopeKind: null,
  },
  {
    kind: "system_context",
    section: "System context",
    menu: "System context for…",
    scopeKind: "software_system",
  },
  {
    kind: "container",
    section: "Containers",
    menu: "Container diagram for…",
    scopeKind: "software_system",
  },
  {
    kind: "component",
    section: "Components",
    menu: "Component diagram for…",
    scopeKind: "container",
  },
]

/** The kind in running text, for example "Container diagram". */
export const KIND_LABEL: Record<ViewKind, string> = {
  system_landscape: "System landscape",
  system_context: "System context",
  container: "Container diagram",
  component: "Component diagram",
}

export function viewKindInfo(kind: string | null | undefined) {
  return VIEW_KINDS.find((k) => k.kind === kind)
}

/**
 * The name a new view starts with: "Online Store: containers". Empty while a view that
 * needs a scope has none.
 */
export function defaultName(
  kind: ViewKind,
  scopeName: string | undefined
): string {
  if (kind === "system_landscape") return "System landscape"
  if (!scopeName) return ""
  const suffix = {
    system_context: "context",
    container: "containers",
    component: "components",
  }[kind]
  return `${scopeName}: ${suffix}`
}

/** What a new view of this kind may be about, by full name, sorted by it. */
export function scopeChoices(
  model: Model,
  kind: ViewKind
): { id: string; label: string }[] {
  const scopeKind = viewKindInfo(kind)?.scopeKind
  if (!scopeKind) return []
  const labels = labelsOf(model)
  return model.elements
    .filter((e) => e.kind === scopeKind)
    .map((e) => ({ id: e.id, label: labels.get(e.id) ?? e.name }))
    .sort((a, b) => a.label.localeCompare(b.label))
}
