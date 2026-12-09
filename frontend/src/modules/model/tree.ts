import type {
  ContainerType,
  DeploymentEnvironment,
  Element,
  Kind,
  Model,
} from "@/api/types"
import { GROUP_PARENT_KINDS, KINDS } from "./kinds"
import { tintClass } from "@/app/colours"
import { type PaletteRow, paletteRowOf, tintOf } from "./c4Colour"
import { scopeHref } from "./useModel"

/** Something that can be created from a row or a section; `to` is the address that starts it. */
export type AddOption = { label: string; to: string }

export type TreeNode = {
  /** Unique in the tree; what folding remembers. */
  key: string
  type: "element" | "group" | "environment"
  id: string
  /** Where the row leads: an element becomes the scope, a group or environment is selected. */
  to: string
  label: string
  kind?: Kind
  /** A container that is one of the usual things has an icon of its own. */
  containerType?: ContainerType | null
  /** A few muted words after the name, such as the technology. */
  hint?: string
  /**
   * The palette row of an element row, null for a deployment element. Groups and
   * environments have none.
   */
  paletteRow?: PaletteRow | null
  /** The class names of the group colour the row is drawn in; none for the default. */
  tint?: string
  adds: AddOption[]
  children: TreeNode[]
}

export type TreeSection = {
  id: "people" | "groups" | "systems" | "external" | "deployment"
  title: string
  adds: AddOption[]
  nodes: TreeNode[]
}

/** The technology, and how many there are when that is not one: "Kubernetes × 3". */
function hintOf(element: Element): string | undefined {
  const many =
    element.instances && element.instances !== "1"
      ? `× ${element.instances}`
      : null
  return [element.technology, many].filter(Boolean).join(" ") || undefined
}

const childKinds = (element: Element) =>
  KINDS.filter((k) => k.parentKinds.includes(element.kind))

/** What can be added inside an element: each kind it can hold, and a group where it can have groups. */
export function addsOf(element: Element): AddOption[] {
  const scope = `&parent=${element.id}`
  return [
    ...childKinds(element).map((k) => ({
      label: k.singular,
      to: `?new=${k.kind}${scope}`,
    })),
    ...(GROUP_PARENT_KINDS.includes(element.kind)
      ? [{ label: "Group", to: `?new=group${scope}` }]
      : []),
  ]
}

/**
 * The model as the explorer shows it: the workspace's groups by name, sections of top-level
 * elements, each with what is inside it, a system's or container's groups as folders that
 * hold their members, and the deployment by environment.
 * With a filter, a row stays if its name or hint contains the filter or
 * something inside it stays.
 */
export function buildTree(model: Model, filter: string): TreeSection[] {
  const needle = filter.trim().toLowerCase()
  const inside = new Map<string, Element[]>()
  for (const element of model.elements) {
    if (!element.parent) continue
    const siblings = inside.get(element.parent)
    if (siblings) siblings.push(element)
    else inside.set(element.parent, [element])
  }
  const node = (element: Element, section: string): TreeNode => {
    return {
      key: `element:${element.id}`,
      type: "element",
      id: element.id,
      to: scopeHref(element.id),
      label: element.name,
      kind: element.kind,
      containerType: element.containerType,
      hint: hintOf(element),
      paletteRow: paletteRowOf(model, element),
      tint: tintOf(model, element),
      adds: addsOf(element),
      children: listed(element, section),
    }
  }

  /**
   * What is inside an element as rows: each of its groups as a folder with its members,
   * then the ungrouped ones.
   */
  const listed = (parent: Element, section: string): TreeNode[] => {
    const elements = inside.get(parent.id) ?? []
    const groups = model.groups.filter((group) => group.parent === parent.id)
    const known = new Set(groups.map((group) => group.id))
    return [
      ...groups.map((group) => ({
        key: `group:${group.id}`,
        type: "group" as const,
        id: group.id,
        to: `?group=${group.id}`,
        label: group.name,
        tint: tintClass(group.colour),
        adds: childKinds(parent).map((k) => ({
          label: k.singular,
          to: `?new=${k.kind}&parent=${parent.id}&group=${group.id}`,
        })),
        children: elements
          .filter((e) => e.group === group.id)
          .map((e) => node(e, section)),
      })),
      ...elements
        .filter((e) => !e.group || !known.has(e.group))
        .map((e) => node(e, section)),
    ]
  }

  const environmentNode = (environment: DeploymentEnvironment): TreeNode => ({
    key: `environment:${environment.id}`,
    type: "environment",
    id: environment.id,
    to: `?environment=${environment.id}`,
    label: environment.name,
    adds: [
      {
        label: "Deployment node",
        to: `?new=deployment_node&environment=${environment.id}`,
      },
    ],
    children: model.elements
      .filter((e) => e.environment === environment.id && !e.parent)
      .map((e) => node(e, "deployment")),
  })

  const matches = (n: TreeNode) =>
    n.label.toLowerCase().includes(needle) ||
    (n.hint?.toLowerCase().includes(needle) ?? false)

  const prune = (nodes: TreeNode[]): TreeNode[] =>
    needle
      ? nodes
          .map((n) => ({ ...n, children: prune(n.children) }))
          .filter((n) => matches(n) || n.children.length > 0)
      : nodes

  /** A section of top-level elements of one kind, as a plain list. */
  const top = (
    section: TreeSection["id"],
    kind: Kind,
    keep: (element: Element) => boolean
  ) =>
    prune(
      model.elements
        .filter((e) => e.kind === kind && keep(e))
        .map((e) => node(e, section))
    )

  /**
   * The groups of the workspace, each once and by name only: their members stand in
   * several sections, so they are not listed inside. Who is in one is set on the person
   * or system.
   */
  const groups = prune(
    model.groups
      .filter((group) => group.parent === null)
      .map((group) => ({
        key: `group:${group.id}`,
        type: "group" as const,
        id: group.id,
        to: `?group=${group.id}`,
        label: group.name,
        tint: tintClass(group.colour),
        adds: [],
        children: [],
      }))
  )

  return [
    {
      id: "groups",
      title: "Groups",
      adds: [{ label: "Group", to: "?new=group" }],
      nodes: groups,
    },
    {
      id: "people",
      title: "People",
      adds: [{ label: "Person", to: "?new=person" }],
      nodes: top("people", "person", () => true),
    },
    {
      id: "systems",
      title: "Internal systems",
      adds: [{ label: "Internal system", to: "?new=software_system" }],
      nodes: top("systems", "software_system", (e) => !e.external),
    },
    {
      id: "external",
      title: "External systems",
      adds: [
        {
          label: "External system",
          to: "?new=software_system&external=true",
        },
      ],
      nodes: top("external", "software_system", (e) => e.external === true),
    },
    {
      id: "deployment",
      title: "Deployment environments",
      adds: [{ label: "Deployment environment", to: "?new=environment" }],
      nodes: prune(model.deploymentEnvironments.map(environmentNode)),
    },
  ]
}

/** The keys of the rows above the row with this `<type>:<id>`, outermost first; null when it is not in the tree. */
export function pathToRow(
  sections: TreeSection[],
  target: string
): string[] | null {
  const within = (nodes: TreeNode[]): string[] | null => {
    for (const node of nodes) {
      if (`${node.type}:${node.id}` === target) return []
      const below = within(node.children)
      if (below) return [node.key, ...below]
    }
    return null
  }
  for (const section of sections) {
    const path = within(section.nodes)
    if (path) return path
  }
  return null
}
