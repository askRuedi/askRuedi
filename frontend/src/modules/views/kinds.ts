import {
  BoxesIcon,
  type LucideIcon,
  MapIcon,
  PuzzleIcon,
  TargetIcon,
} from "lucide-react"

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
  /** Its name where a level is chosen for a new view, and what such a view shows. */
  title: string
  hint: string
  scopeKind: Kind | null
}[] = [
  {
    kind: "system_landscape",
    section: "System landscape",
    title: "System landscape",
    hint: "People and systems across the enterprise",
    scopeKind: null,
  },
  {
    kind: "system_context",
    section: "System context",
    title: "System context",
    hint: "One system and its environment",
    scopeKind: "software_system",
  },
  {
    kind: "container",
    section: "Containers",
    title: "Container diagram",
    hint: "Applications and data stores in a system",
    scopeKind: "software_system",
  },
  {
    kind: "component",
    section: "Components",
    title: "Component diagram",
    hint: "Internal parts of one container",
    scopeKind: "container",
  },
]

/** A view has no picture of itself to show small; its kind's icon stands for it. */
export const KIND_ICON: Record<ViewKind, LucideIcon> = {
  system_landscape: MapIcon,
  system_context: TargetIcon,
  container: BoxesIcon,
  component: PuzzleIcon,
}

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
