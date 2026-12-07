import type { Model } from "@/api/types"
import type { Selection } from "./useModel"
import { KINDS } from "./kinds"

/**
 * What deleting an element takes with it, as the sentence the confirmation shows:
 * everything inside it, the instances of any of that on deployment nodes, the groups
 * and every relationship that touches any of it. Null when nothing else goes.
 */
export function whatGoesWith(model: Model, elementId: string): string | null {
  if (!model.elements.some((e) => e.id === elementId)) return null
  const going = goingWith(model, elementId)
  const others = new Set(going)
  others.delete(elementId)
  return sentence(counts(model, going, others))
}

/** The element and every element deleted with it. */
export function goingWith(model: Model, elementId: string): Set<string> {
  const going = new Set([elementId])
  // Sweep until stable: what sits inside something that goes, or is an instance of it, goes too.
  for (let grew = true; grew;) {
    grew = false
    for (const element of model.elements) {
      if (going.has(element.id)) continue
      if (
        (element.parent && going.has(element.parent)) ||
        (element.instanceOf && going.has(element.instanceOf))
      ) {
        going.add(element.id)
        grew = true
      }
    }
  }
  return going
}

/** Every id that goes when a row of the tree is deleted: elements, groups, environments and relationships alike. */
export function goneWith(
  model: Model,
  deleting: { type: "element" | "group" | "environment"; id: string }
): Set<string> {
  const gone = new Set<string>([deleting.id])
  if (deleting.type !== "group") {
    const elements =
      deleting.type === "element"
        ? goingWith(model, deleting.id)
        : model.elements
            .filter((e) => e.environment === deleting.id)
            .map((e) => e.id)
    for (const id of elements) gone.add(id)
    for (const g of model.groups)
      if (g.parent && gone.has(g.parent)) gone.add(g.id)
    for (const r of model.relationships) {
      if (gone.has(r.source) || gone.has(r.target)) gone.add(r.id)
    }
  }
  return gone
}

/**
 * Whether deleting a row of the tree takes away what the details pane has open: the thing
 * itself, or what a new one was to start in or from.
 */
export function closesSelection(
  model: Model,
  deleting: { type: "element" | "group" | "environment"; id: string },
  selection: Selection
): boolean {
  const gone = goneWith(model, deleting)
  switch (selection.type) {
    case "element":
      return gone.has(selection.element.id)
    case "relationship":
      return gone.has(selection.relationship.id)
    case "group":
      return gone.has(selection.group.id)
    case "environment":
      return gone.has(selection.environment.id)
    case "new":
      return [
        selection.parent,
        selection.group,
        selection.environment,
        selection.source,
      ].some((id) => id !== undefined && gone.has(id))
    default:
      return false
  }
}

/** What deleting a deployment environment takes with it: everything deployed in it. */
export function whatGoesWithEnvironment(
  model: Model,
  environmentId: string
): string | null {
  const going = new Set(
    model.elements
      .filter((e) => e.environment === environmentId)
      .map((e) => e.id)
  )
  return sentence(counts(model, going, going))
}

/**
 * The parts of the sentence. `going` is every element that is deleted; `named` are
 * those of them the sentence counts (not the one the question is about).
 */
function counts(
  model: Model,
  going: Set<string>,
  named: Set<string>
): string[] {
  const ofKinds = (deployment: boolean) =>
    KINDS.filter((info) => info.deployment === deployment).map((info) =>
      counted(
        model.elements.filter((e) => e.kind === info.kind && named.has(e.id))
          .length,
        info.singular,
        info.plural
      )
    )
  const groups = model.groups.filter(
    (g) => g.parent !== null && going.has(g.parent)
  ).length
  const relationships = model.relationships.filter(
    (r) => going.has(r.source) || going.has(r.target)
  ).length
  return [
    ...ofKinds(false),
    counted(groups, "group", "groups"),
    ...ofKinds(true),
    counted(relationships, "relationship", "relationships"),
  ]
}

function counted(count: number, singular: string, plural: string): string {
  if (count === 0) return ""
  return `${count} ${(count === 1 ? singular : plural).toLowerCase()}`
}

/** "This also deletes a, b and c." from the parts that are not empty. */
function sentence(parts: string[]): string | null {
  const named = parts.filter(Boolean)
  if (named.length === 0) return null
  const list =
    named.length === 1
      ? named[0]
      : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`
  return `This also deletes ${list}.`
}
