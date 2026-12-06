import type {
  DeploymentEnvironment,
  Element,
  Group,
  Kind,
  Model,
} from "@/api/types"
import { GROUP_PARENT_KINDS, KINDS, type KindInfo } from "./kinds"

/** Something that can be created from a row or a section; `to` is the address that starts it. */
export type AddOption = { label: string; to: string }

export type TreeNode = {
  /** Unique in the tree; what folding remembers. */
  key: string
  type: "element" | "group" | "environment"
  id: string
  label: string
  kind?: Kind
  /** A few muted words after the name, such as the technology. */
  hint?: string
  /** A person outside the organisation; external systems have a section of their own. */
  external?: boolean
  adds: AddOption[]
  children: TreeNode[]
}

export type TreeSection = {
  id: "people" | "systems" | "external" | "deployment"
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
  const inUse = new Set(model.elements.map((e) => e.group).filter(Boolean))
  const groupsOf = (parent: string | null) =>
    model.groups.filter((group) => group.parent === parent)

  /**
   * Elements that share a parent as rows: each group of that parent with its members
   * inside it, then the ungrouped ones. `scope` is the address part that puts a new
   * element where these are; `kinds` is what can be added there.
   */
  const listed = (
    elements: Element[],
    groups: Group[],
    section: string,
    kinds: KindInfo[],
    scope: string,
    emptyGroups: boolean
  ): TreeNode[] => {
    const known = new Set(groups.map((group) => group.id))
    const rows: TreeNode[] = []
    for (const group of groups) {
      const members = elements.filter((e) => e.group === group.id)
      // A group nobody is in yet shows where `emptyGroups` says; one with members, only beside them.
      if (members.length === 0 && (!emptyGroups || inUse.has(group.id))) continue
      rows.push({
        // A group of the workspace can show in several sections; each row folds on its own.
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
      hint: hintOf(element),
      external:
        element.kind === "person" && element.location === "external"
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
        scope,
        true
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

  /**
   * A section of top-level elements of one kind, with the workspace's groups. `one` is
   * what the section calls one of its elements, for adding one to a group.
   */
  const top = (
    section: TreeSection["id"],
    kind: Kind,
    one: string,
    scope: string,
    keep: (element: Element) => boolean,
    emptyGroups: boolean
  ) =>
    prune(
      listed(
        model.elements.filter((e) => e.kind === kind && keep(e)),
        groupsOf(null),
        section,
        KINDS.filter((k) => k.kind === kind).map((k) => ({
          ...k,
          singular: one,
        })),
        scope,
        emptyGroups
      )
    )

  return [
    {
      id: "people",
      title: "People",
      adds: [{ label: "Person", to: "?new=person" }],
      nodes: top("people", "person", "Person", "", () => true, false),
    },
    {
      id: "systems",
      title: "Internal systems",
      adds: [
        { label: "Internal system", to: "?new=software_system" },
        { label: "Group", to: "?new=group" },
      ],
      // A group nobody is in yet has to show somewhere: here.
      nodes: top(
        "systems",
        "software_system",
        "Internal system",
        "",
        (e) => e.location !== "external",
        true
      ),
    },
    {
      id: "external",
      title: "External systems",
      adds: [
        {
          label: "External system",
          to: "?new=software_system&location=external",
        },
      ],
      nodes: top(
        "external",
        "software_system",
        "External system",
        "&location=external",
        (e) => e.location === "external",
        false
      ),
    },
    {
      id: "deployment",
      title: "Deployment environments",
      adds: [{ label: "Deployment environment", to: "?new=environment" }],
      nodes: prune(model.deploymentEnvironments.map(environmentNode)),
    },
  ]
}
