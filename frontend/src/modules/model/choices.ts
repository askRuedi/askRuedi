import type { Element, Group, Model } from "@/api/types"
import { canConnect, type KindInfo } from "./kinds"

/**
 * What the forms of the details pane offer in their lists. Pure, so that a form can
 * compute them once per model rather than on every keystroke.
 */

/**
 * The label of every element, as `labelOf` gives it, computed in one pass over the model.
 * A form with a list of elements builds this once per model.
 */
export function labelsOf(model: Model): Map<string, string> {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const environments = new Map(
    model.deploymentEnvironments.map((env) => [env.id, env.name])
  )
  const labels = new Map<string, string>()
  const label = (element: Element, seen: Set<string>): string => {
    const known = labels.get(element.id)
    if (known !== undefined) return known
    const parent = element.parent ? byId.get(element.parent) : undefined
    let text: string
    if (parent && !seen.has(parent.id)) {
      seen.add(element.id)
      text = `${label(parent, seen)} / ${element.name}`
    } else {
      // The top of the chain, or where a cycle (which the rules forbid) would close.
      const environment = element.environment
        ? environments.get(element.environment)
        : undefined
      text =
        environment && !parent
          ? `${environment} / ${element.name}`
          : element.name
    }
    labels.set(element.id, text)
    return text
  }
  for (const element of model.elements) label(element, new Set([element.id]))
  return labels
}

/** Everything inside an element: it cannot be moved into any of that. */
export function descendantsOf(model: Model, id: string): Set<string> {
  const children = new Map<string, string[]>()
  for (const e of model.elements) {
    if (!e.parent) continue
    const list = children.get(e.parent)
    if (list) list.push(e.id)
    else children.set(e.parent, [e.id])
  }
  const inside = new Set<string>()
  const queue = [...(children.get(id) ?? [])]
  while (queue.length > 0) {
    const next = queue.pop()!
    if (next === id || inside.has(next)) continue
    inside.add(next)
    queue.push(...(children.get(next) ?? []))
  }
  return inside
}

/**
 * The elements an element of `info`'s kind can sit inside: of the right kind, in the same
 * deployment environment for a deployment element, and never the element itself or
 * something inside it.
 */
export function parentChoices(
  model: Model,
  info: KindInfo,
  element?: Element,
  environment?: string | null
): Element[] {
  const inside = element ? descendantsOf(model, element.id) : new Set<string>()
  return model.elements.filter(
    (e) =>
      info.parentKinds.includes(e.kind) &&
      (!info.deployment || e.environment === environment) &&
      e.id !== element?.id &&
      !inside.has(e.id)
  )
}

/** The groups an element can be in: those of its parent, or of the workspace without one. */
export function groupChoices(model: Model, parent: string): Group[] {
  return model.groups.filter((g) => g.parent === (parent || null))
}

/**
 * The group a form shows as chosen: `group` while it is still one of the parent's groups,
 * otherwise none (it was deleted, or belongs to another parent).
 */
export function chosenGroup(
  model: Model,
  parent: string,
  group: string
): string {
  return groupChoices(model, parent).some((g) => g.id === group) ? group : ""
}

/** What an element sits inside, from its parent up. Stops at a cycle, which the rules forbid. */
export function ancestorsOf(model: Model, id: string): Set<string> {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const above = new Set<string>()
  for (let at = byId.get(id)?.parent; at && at !== id && !above.has(at);) {
    above.add(at)
    at = byId.get(at)?.parent ?? null
  }
  return above
}

/**
 * What a relationship from `source` can point at: kinds the source may connect to, in the
 * same deployment environment, and not the source itself, what it sits inside or what sits
 * inside it. Without a source, everything.
 */
export function targetChoices(model: Model, source: string): Element[] {
  const from = model.elements.find((e) => e.id === source)
  if (!from) return model.elements
  const related = new Set([
    from.id,
    ...ancestorsOf(model, from.id),
    ...descendantsOf(model, from.id),
  ])
  return model.elements.filter(
    (e) =>
      !related.has(e.id) &&
      canConnect(from.kind, e.kind) &&
      e.environment === from.environment
  )
}

/** The target to keep when the source changes: the chosen one if the new source can point at it. */
export function keptTarget(
  model: Model,
  source: string,
  target: string
): string {
  return targetChoices(model, source).some((e) => e.id === target) ? target : ""
}
