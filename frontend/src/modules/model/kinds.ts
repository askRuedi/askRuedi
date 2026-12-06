import {
  AppWindowIcon,
  BoxIcon,
  NetworkIcon,
  PackageIcon,
  PuzzleIcon,
  ServerIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react"

import {
  COLLECTION_OF,
  type Element,
  type ElementCollection,
  type Kind,
  type Model,
} from "@/api/types"

/** What the workspace screen needs to know about each kind of element, in display order. */
export type KindInfo = {
  kind: Kind
  collection: ElementCollection
  /** Heading of the group, for example "People". */
  plural: string
  /** One of them, for example "Person". */
  singular: string
  icon: LucideIcon
  /** The kinds it may sit inside. Empty: it is top-level. */
  parentKinds: Kind[]
  /** It can also stand without a parent: a deployment node at the top of its environment. */
  parentOptional: boolean
  /** Part of a deployment: it belongs to one deployment environment. */
  deployment: boolean
  /** For an instance: the kind of element it is an instance of. */
  instantiates?: Kind
  /** Which fields it has beyond name and description. */
  fields: {
    technology: boolean
    location: boolean
    group: boolean
    instances: boolean
  }
}

function info(
  kind: Kind,
  singular: string,
  plural: string,
  icon: LucideIcon,
  more: Partial<Omit<KindInfo, "fields">> & {
    fields?: Partial<KindInfo["fields"]>
  } = {}
): KindInfo {
  return {
    kind,
    collection: COLLECTION_OF[kind],
    plural,
    singular,
    icon,
    parentKinds: [],
    parentOptional: false,
    deployment: false,
    ...more,
    fields: {
      technology: false,
      location: false,
      group: false,
      instances: false,
      ...more.fields,
    },
  }
}

const IN_A_NODE = {
  parentKinds: ["deployment_node"] as Kind[],
  deployment: true,
}

export const KINDS: KindInfo[] = [
  info("person", "Person", "People", UserIcon, {
    fields: { location: true, group: true },
  }),
  info("software_system", "Software system", "Software systems", BoxIcon, {
    fields: { location: true, group: true },
  }),
  info("container", "Container", "Containers", AppWindowIcon, {
    parentKinds: ["software_system"],
    fields: { technology: true, group: true },
  }),
  info("component", "Component", "Components", PuzzleIcon, {
    parentKinds: ["container"],
    fields: { technology: true, group: true },
  }),
  info("deployment_node", "Deployment node", "Deployment nodes", ServerIcon, {
    ...IN_A_NODE,
    parentOptional: true,
    fields: { technology: true, instances: true },
  }),
  info(
    "infrastructure_node",
    "Infrastructure node",
    "Infrastructure nodes",
    NetworkIcon,
    { ...IN_A_NODE, fields: { technology: true } }
  ),
  info(
    "software_system_instance",
    "Software system instance",
    "Software system instances",
    PackageIcon,
    { ...IN_A_NODE, instantiates: "software_system" }
  ),
  info(
    "container_instance",
    "Container instance",
    "Container instances",
    PackageIcon,
    { ...IN_A_NODE, instantiates: "container" }
  ),
]

export function kindInfo(
  kind: string | null | undefined
): KindInfo | undefined {
  return KINDS.find((k) => k.kind === kind)
}

/** The kinds whose children can be put into groups. */
export const GROUP_PARENT_KINDS: Kind[] = ["software_system", "container"]

const STATIC: Kind[] = ["person", "software_system", "container", "component"]
const DEPLOYMENT: Kind[] = KINDS.filter((k) => k.deployment).map((k) => k.kind)

/**
 * Whether a relationship may lead from one kind to another. The server decides; this
 * mirrors its table so that a form only offers what can be saved.
 */
export function canConnect(source: Kind, target: Kind): boolean {
  switch (source) {
    case "deployment_node":
      return target === "deployment_node"
    case "infrastructure_node":
      return DEPLOYMENT.includes(target)
    case "software_system_instance":
    case "container_instance":
      return target === "infrastructure_node"
    default:
      return STATIC.includes(target)
  }
}

/** Internal elements before external ones; within each, the order they came in (by name). */
export function internalFirst(elements: Element[]): Element[] {
  return [
    ...elements.filter((e) => e.location === "internal"),
    ...elements.filter((e) => e.location !== "internal"),
  ]
}

/**
 * What an element is called where it stands alone, in a list or a sentence: the names
 * from the top down to it, "Online Store / Web App". A deployment element starts at its
 * environment: "Live / AWS / Load balancer".
 */
export function labelOf(model: Model, id: string): string {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const names: string[] = []
  const seen = new Set<string>()
  let top: Element | undefined
  for (
    let e = byId.get(id);
    e && !seen.has(e.id);
    e = e.parent ? byId.get(e.parent) : undefined
  ) {
    seen.add(e.id)
    names.unshift(e.name)
    top = e
  }
  const environment = model.deploymentEnvironments.find(
    (env) => env.id === top?.environment
  )
  if (environment && !top?.parent) names.unshift(environment.name)
  return names.join(" / ")
}
