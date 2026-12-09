import type { Element, Model } from "@/api/types"
import { tintClass } from "@/app/colours"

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

/** C4's names for its four types: what Views writes wherever it names an element's type. */
const TYPE_NAMES: Partial<Record<Element["kind"], string>> = {
  person: "Person",
  software_system: "Software System",
  container: "Container",
  component: "Component",
}

/** C4's name for an element's type; none for a deployment kind. */
export function c4TypeName(kind: Element["kind"]): string | undefined {
  return TYPE_NAMES[kind]
}

/** A row's type name, whether it is external, and its name in the legend. */
function named(kind: Element["kind"], external: boolean) {
  const type = TYPE_NAMES[kind]!
  return { type, external, label: external ? `External ${type}` : type }
}

/**
 * What a component needs to draw an element in its row: C4's name for its type, whether it
 * is external, the row's name in the legend, the fill and border tokens as CSS values, and
 * the class names that fill a shape with the fill colour and give it the border colour and
 * the text colour. The tokens are in `index.css`. Written out in full, so that Tailwind
 * finds every class.
 */
export const PALETTE: Record<
  PaletteRow,
  {
    type: string
    external: boolean
    label: string
    fill: string
    border: string
    className: string
  }
> = {
  person: {
    ...named("person", false),
    fill: "var(--c4-person)",
    border: "var(--c4-person-border)",
    className: "border-(--c4-person-border) bg-(--c4-person) text-(color:--c4-text)",
  },
  softwareSystem: {
    ...named("software_system", false),
    fill: "var(--c4-system)",
    border: "var(--c4-system-border)",
    className: "border-(--c4-system-border) bg-(--c4-system) text-(color:--c4-text)",
  },
  container: {
    ...named("container", false),
    fill: "var(--c4-container)",
    border: "var(--c4-container-border)",
    className: "border-(--c4-container-border) bg-(--c4-container) text-(color:--c4-text)",
  },
  component: {
    ...named("component", false),
    fill: "var(--c4-component)",
    border: "var(--c4-component-border)",
    className: "border-(--c4-component-border) bg-(--c4-component) text-(color:--c4-component-text)",
  },
  externalPerson: {
    ...named("person", true),
    fill: "var(--c4-external-person)",
    border: "var(--c4-external-person-border)",
    className:
      "border-(--c4-external-person-border) bg-(--c4-external-person) text-white",
  },
  externalSoftwareSystem: {
    ...named("software_system", true),
    fill: "var(--c4-external-system)",
    border: "var(--c4-external-system-border)",
    className:
      "border-(--c4-external-system-border) bg-(--c4-external-system) text-white",
  },
  externalContainer: {
    ...named("container", true),
    fill: "var(--c4-external-container)",
    border: "var(--c4-external-container-border)",
    className:
      "border-(--c4-external-container-border) bg-(--c4-external-container) text-white",
  },
  externalComponent: {
    ...named("component", true),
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

/** The element and what it sits inside, innermost first. */
function upwards(model: Model, element: Element): Element[] {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const path: Element[] = []
  for (
    let e: Element | undefined = element;
    e && !path.includes(e);
    e = e.parent ? byId.get(e.parent) : undefined
  ) {
    path.push(e)
  }
  return path
}

/** A person or software system by its flag; anything else by its software system's. */
function isExternal(model: Model, element: Element): boolean {
  if (element.kind === "person") return element.external === true
  const system = upwards(model, element).find(
    (e) => e.kind === "software_system"
  )
  return system?.external === true
}

/**
 * The class names that give an element its group's colour: the colour of its own group, or
 * else of the nearest group around what it sits inside. None when no such group has a
 * colour: the element then has the workspace's, which the shell sets for everything. None
 * for an external or a deployment element either: external stays grey.
 */
export function tintOf(model: Model, element: Element): string | undefined {
  if (!ROWS[element.kind] || isExternal(model, element)) return undefined
  for (const e of upwards(model, element)) {
    const colour = model.groups.find((g) => g.id === e.group)?.colour
    if (colour) return tintClass(colour)
  }
  return undefined
}
