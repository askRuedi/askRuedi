import type { Element, Model } from "@/api/types"
import { kindInfo } from "./kinds"

/**
 * The colour an element is drawn in. People are green, internal software blue, external
 * software amber; deployment stays neutral until deployment views are designed.
 */
export type Tone = "person" | "internal" | "external" | "neutral"

/**
 * An element's tone. A person is `person`; a software system is `external` or `internal`
 * by its flag; a container or component has the tone of its software system.
 */
export function toneOf(model: Model, element: Element): Tone {
  if (element.kind === "person") return "person"
  if (kindInfo(element.kind)?.deployment) return "neutral"
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const seen = new Set<string>()
  for (
    let e: Element | undefined = element;
    e && !seen.has(e.id);
    e = e.parent ? byId.get(e.parent) : undefined
  ) {
    seen.add(e.id)
    if (e.kind === "software_system")
      return e.external ? "external" : "internal"
  }
  return "neutral"
}

/**
 * Class names per tone, built from the tokens: the text and icon colour, the faint tint
 * (opaque, over the card colour), the border, the stripe.
 */
export const TONE: Record<
  Tone,
  { text: string; tint: string; border: string; stripe: string }
> = {
  person: {
    text: "text-person",
    tint: "bg-[color-mix(in_oklab,var(--person)_7%,var(--card))]",
    border: "border-person/45",
    stripe: "bg-person",
  },
  internal: {
    text: "text-internal",
    tint: "bg-[color-mix(in_oklab,var(--internal)_7%,var(--card))]",
    border: "border-internal/45",
    stripe: "bg-internal",
  },
  external: {
    text: "text-external",
    tint: "bg-[color-mix(in_oklab,var(--external)_7%,var(--card))]",
    border: "border-external/50",
    stripe: "bg-external",
  },
  neutral: {
    text: "text-muted-foreground",
    tint: "bg-card",
    border: "border-border",
    stripe: "bg-muted-foreground",
  },
}
