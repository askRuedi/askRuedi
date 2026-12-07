import type {
  ContainerType,
  DeploymentEnvironment,
  Element,
  Group,
  Kind,
  Model,
} from "@/api/types"
import { GROUP_PARENT_KINDS, KINDS, type KindInfo } from "./kinds"
import { type PaletteRow, paletteRowOf } from "./c4Colour"

/** Something that can be created from a row or a section; `to` is the address that starts it. */
export type AddOption = { label: string; to: string }

export type TreeNode = {
  /** Unique in the tree; what folding remembers. */
  key: string
  type: "element" | "group" | "environment"
  id: string
  label: string
  kind?: Kind
  /** A container that is one of the usual things has an icon of its own. */
  containerType?: ContainerType | null
  /** A few muted words after the name, such as the technology. */
  hint?: string
  /** A person outside the organisation; external systems have a section of their own. */
  external?: boolean
  /**
   * The palette row of an element row, null for a deployment element. Groups and
   * environments have none.
   */
  paletteRow?: PaletteRow | null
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

/**
 * The model as the explorer shows it: sections of top-level elements, each with what is
 * inside it, groups as rows that hold their members, and the deployment by environment.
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
  const groupsOf = (parent: string | null) =>
    model.groups.filter((group) => group.parent === parent)

  /**
   * The elements inside a system or container as rows: each group of that parent with its
   * members inside it, then the ungrouped ones. `scope` is the address part that puts a new
   * element where these are; `kinds` is what can be added there.
   */
  const listed = (
    elements: Element[],
    groups: Group[],
    section: string,
    kinds: KindInfo[],
    scope: string
  ): TreeNode[] => {
    const known = new Set(groups.map((group) => group.id))
    const rows: TreeNode[] = []
    for (const group of groups) {
      const members = elements.filter((e) => e.group === group.id)
      rows.push({
        key: `group:${group.id}@${section}`,
        type: "group",
        id: group.id,
        label: group.name,
        adds: kinds.map((k) => ({
          label: k.singular,
          to: `?new=${k.kind}${scope}&group=${group.id}`,
        })),
        children: members.map((e) => node(e, section)),
      })
    }
    for (const element of elements) {
      if (!element.group || !known.has(element.group)) {
        rows.push(node(element, section))
      }
    }
    return rows
  }

  const node = (element: Element, section: string): TreeNode => {
    const kinds = KINDS.filter((k) => k.parentKinds.includes(element.kind))
    const scope = `&parent=${element.id}`
    return {
      key: `element:${element.id}`,
      type: "element",
      id: element.id,
      label: element.name,
      kind: element.kind,
      containerType: element.containerType,
      hint: hintOf(element),
      paletteRow: paletteRowOf(model, element),
      external:
        element.kind === "person" && element.external === true
          ? true
          : undefined,
      adds: [
        ...kinds.map((k) => ({
          label: k.singular,
          to: `?new=${k.kind}${scope}`,
        })),
        ...(GROUP_PARENT_KINDS.includes(element.kind)
          ? [{ label: "Group", to: `?new=group${scope}` }]
          : []),
      ],
      children: listed(
        inside.get(element.id) ?? [],
        groupsOf(element.id),
        section,
        kinds,
        scope
      ),
    }
  }

  const environmentNode = (environment: DeploymentEnvironment): TreeNode => ({
    key: `environment:${environment.id}`,
    type: "environment",
    id: environment.id,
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
   * The groups of the workspace, each once and by name only: a group is a named boundary
   * around people and software systems, not something they sit inside. Who is in one is
   * set on the person or system.
   */
  const workspaceGroups = prune(
    groupsOf(null).map((group) => ({
      key: `group:${group.id}`,
      type: "group" as const,
      id: group.id,
      label: group.name,
      adds: [],
      children: [],
    }))
  )

  return [
    {
      id: "groups",
      title: "Groups",
      adds: [{ label: "Group", to: "?new=group" }],
      nodes: workspaceGroups,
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
