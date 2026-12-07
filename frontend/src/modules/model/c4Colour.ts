import type { Element, Model } from "@/api/types"

/**
 * A row of C4-PlantUML's palette. An element's colour follows from its C4 type and from
 * whether it is external, so there are eight rows. Deployment elements have none.
 */
export type PaletteRow =
  | "person"
  | "softwareSystem"
  | "container"
  | "component"
  | "externalPerson"
  | "externalSoftwareSystem"
  | "externalContainer"
  | "externalComponent"

/**
 * What a component needs to draw an element in its row: C4's name for it, the fill and
 * border tokens as CSS values, and the class names that fill a shape with the fill colour
 * and give it the border colour and the text colour. The tokens are in `index.css`.
 * Written out in full, so that Tailwind finds every class.
 */
export const PALETTE: Record<
  PaletteRow,
  { label: string; fill: string; border: string; className: string }
> = {
  person: {
    label: "Person",
    fill: "var(--c4-person)",
    border: "var(--c4-person-border)",
    className: "border-(--c4-person-border) bg-(--c4-person) text-white",
  },
  softwareSystem: {
    label: "Software System",
    fill: "var(--c4-system)",
    border: "var(--c4-system-border)",
    className: "border-(--c4-system-border) bg-(--c4-system) text-white",
  },
  container: {
    label: "Container",
    fill: "var(--c4-container)",
    border: "var(--c4-container-border)",
    className: "border-(--c4-container-border) bg-(--c4-container) text-white",
  },
  component: {
    label: "Component",
    fill: "var(--c4-component)",
    border: "var(--c4-component-border)",
    className: "border-(--c4-component-border) bg-(--c4-component) text-black",
  },
  externalPerson: {
    label: "External Person",
    fill: "var(--c4-external-person)",
    border: "var(--c4-external-person-border)",
    className:
      "border-(--c4-external-person-border) bg-(--c4-external-person) text-white",
  },
  externalSoftwareSystem: {
    label: "External Software System",
    fill: "var(--c4-external-system)",
    border: "var(--c4-external-system-border)",
    className:
      "border-(--c4-external-system-border) bg-(--c4-external-system) text-white",
  },
  externalContainer: {
    label: "External Container",
    fill: "var(--c4-external-container)",
    border: "var(--c4-external-container-border)",
    className:
      "border-(--c4-external-container-border) bg-(--c4-external-container) text-white",
  },
  externalComponent: {
    label: "External Component",
    fill: "var(--c4-external-component)",
    border: "var(--c4-external-component-border)",
    className:
      "border-(--c4-external-component-border) bg-(--c4-external-component) text-black",
  },
}

/** The rows in C4's order, the legend's: coarser first, external after. */
export const PALETTE_ROWS = Object.keys(PALETTE) as PaletteRow[]

/** The rows of the four C4 types; deployment kinds are not among them. */
const ROWS: Partial<Record<Element["kind"], [PaletteRow, PaletteRow]>> = {
  person: ["person", "externalPerson"],
  software_system: ["softwareSystem", "externalSoftwareSystem"],
  container: ["container", "externalContainer"],
  component: ["component", "externalComponent"],
}

/**
 * The palette row of an element: its C4 type, and whether it is external. A person or a
 * software system is external by its own `external`; a container or component is external
 * when its software system is. A deployment element has no row and stays neutral.
 */
export function paletteRowOf(
  model: Model,
  element: Element
): PaletteRow | null {
  const rows = ROWS[element.kind]
  if (!rows) return null
  return isExternal(model, element) ? rows[1] : rows[0]
}

/** A person or software system by its flag; anything else by its software system's. */
function isExternal(model: Model, element: Element): boolean {
  if (element.kind === "person") return element.external === true
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const seen = new Set<string>()
  for (
    let e: Element | undefined = element;
    e && !seen.has(e.id);
    e = e.parent ? byId.get(e.parent) : undefined
  ) {
    seen.add(e.id)
    if (e.kind === "software_system") return e.external === true
  }
  return false
}
