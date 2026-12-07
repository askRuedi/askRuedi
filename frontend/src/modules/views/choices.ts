import type { Element, Kind, Model, ViewDetail, ViewKind } from "@/api/types"
import { buildTree, type TreeNode } from "../model/tree"

/** The kinds of element each kind of view may show as cards. Mirrors the server's `ViewKind.shows`. */
const SHOWS: Record<ViewKind, Kind[]> = {
  system_landscape: ["person", "software_system"],
  system_context: ["person", "software_system"],
  container: ["person", "software_system", "container"],
  component: ["person", "software_system", "container", "component"],
}

/** The parent, its parent and so on, nearest first. */
export function ancestorsOf(byId: Map<string, Element>, id: string): string[] {
  const out: string[] = []
  const seen = new Set<string>([id])
  for (
    let p = byId.get(id)?.parent;
    p && !seen.has(p);
    p = byId.get(p)?.parent
  ) {
    seen.add(p)
    out.push(p)
  }
  return out
}

/** The model's elements in the order the explorer's tree lists them. */
function inTreeOrder(model: Model): Element[] {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const out: Element[] = []
  const walk = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      const element = node.type === "element" ? byId.get(node.id) : undefined
      if (element) out.push(element)
      walk(node.children)
    }
  }
  for (const section of buildTree(model, "")) walk(section.nodes)
  return out
}

/** The elements that may be put on the view and are not on it, in tree order. Mirrors the server's rules. */
export function addableElements(view: ViewDetail, model: Model): Element[] {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const cards = new Set(view.elements.map((e) => e.element))
  const shows = SHOWS[view.kind]
  const aboveScope = view.scope ? ancestorsOf(byId, view.scope) : []
  // Every ancestor of a card: an element that is one of these has something inside it on the view.
  const holding = new Set([...cards].flatMap((c) => ancestorsOf(byId, c)))

  return inTreeOrder(model).filter((element) => {
    if (cards.has(element.id) || !shows.includes(element.kind)) return false
    // The scope of a container or component view, and whatever holds it, is the frame.
    if (element.id === view.scope && view.kind !== "system_context")
      return false
    if (aboveScope.includes(element.id)) return false
    if (holding.has(element.id)) return false
    return !ancestorsOf(byId, element.id).some((a) => cards.has(a))
  })
}

/** What a drag changed: the cards whose rounded position differs. */
export function movesOf(
  before: Map<string, { x: number; y: number }>,
  after: { id: string; x: number; y: number }[]
): { element: string; x: number; y: number }[] {
  return after.flatMap((card) => {
    const x = Math.round(card.x)
    const y = Math.round(card.y)
    const was = before.get(card.id)
    if (was && Math.round(was.x) === x && Math.round(was.y) === y) return []
    return [{ element: card.id, x, y }]
  })
}

/** Whether view `a` has every card where `b` has it, and no other cards: an answer is drawn. */
export function samePlaces(a: ViewDetail, b: ViewDetail): boolean {
  if (a.elements.length !== b.elements.length) return false
  const at = new Map(b.elements.map((e) => [e.element, e]))
  return a.elements.every((e) => {
    const other = at.get(e.element)
    return other !== undefined && other.x === e.x && other.y === e.y
  })
}
