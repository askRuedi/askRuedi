import { BoxIcon, UserIcon, type LucideIcon } from "lucide-react"

import type { Element, ElementCollection, Kind } from "@/api/types"

/** What the workspace screen needs to know about each kind of element, in display order. */
export type KindInfo = {
  kind: Kind
  collection: ElementCollection
  /** Heading of the group, for example "People". */
  plural: string
  /** One of them, for example "Person". */
  singular: string
  icon: LucideIcon
}

export const KINDS: KindInfo[] = [
  {
    kind: "person",
    collection: "people",
    plural: "People",
    singular: "Person",
    icon: UserIcon,
  },
  {
    kind: "software_system",
    collection: "software-systems",
    plural: "Software systems",
    singular: "Software system",
    icon: BoxIcon,
  },
]

export function kindInfo(kind: string | null): KindInfo | undefined {
  return KINDS.find((k) => k.kind === kind)
}

/** Internal elements before external ones; within each, the order they came in (by name). */
export function internalFirst(elements: Element[]): Element[] {
  return [
    ...elements.filter((e) => e.location === "internal"),
    ...elements.filter((e) => e.location !== "internal"),
  ]
}
