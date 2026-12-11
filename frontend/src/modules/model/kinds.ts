import {
  AppWindowIcon,
  BotIcon,
  BoxIcon,
  BoxesIcon,
  CogIcon,
  DatabaseIcon,
  HardDriveIcon,
  HexagonIcon,
  MonitorIcon,
  NetworkIcon,
  PackageIcon,
  PlugIcon,
  PuzzleIcon,
  ServerIcon,
  SmartphoneIcon,
  SparklesIcon,
  SquareFunctionIcon,
  TerminalIcon,
  UserIcon,
  WorkflowIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react"

import {
  COLLECTION_OF,
  type ContainerType,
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
    containerType: boolean
    external: boolean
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
      // Every kind can have technologies; C4 expects them on containers and components.
      technology: true,
      containerType: false,
      external: false,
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

/** What other modules call an element when they add sections or notes to its details and deletion. */
export const ELEMENT_SUBJECT = "element"

/**
 * The view a finding of the health check concerns, for the module that owns views: its
 * section in the "details" place is a link to the view, the one in "actions" opens it.
 */
export const FINDING_VIEW_SUBJECT = "finding-view"

export const KINDS: KindInfo[] = [
  info("person", "Person", "People", UserIcon, {
    fields: { external: true, group: true },
  }),
  info("software_system", "Software system", "Software systems", BoxIcon, {
    fields: { external: true, group: true },
  }),
  info("container", "Container", "Containers", BoxesIcon, {
    parentKinds: ["software_system"],
    fields: { technology: true, containerType: true, group: true },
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

/** What a container can be, in the order a form offers it, each with its own icon. */
export const CONTAINER_TYPES: {
  value: ContainerType
  label: string
  icon: LucideIcon
}[] = [
  { value: "web_app", label: "Web app", icon: AppWindowIcon },
  { value: "mobile_app", label: "Mobile app", icon: SmartphoneIcon },
  { value: "desktop_app", label: "Desktop app", icon: MonitorIcon },
  { value: "command_line_app", label: "Command-line app", icon: TerminalIcon },
  { value: "api", label: "API", icon: PlugIcon },
  { value: "service", label: "Service", icon: HexagonIcon },
  { value: "worker", label: "Worker", icon: CogIcon },
  {
    value: "serverless_function",
    label: "Serverless function",
    icon: SquareFunctionIcon,
  },
  { value: "ai_agent", label: "AI agent", icon: BotIcon },
  { value: "ai_function", label: "AI function", icon: SparklesIcon },
  { value: "database", label: "Database", icon: DatabaseIcon },
  { value: "message_broker", label: "Message broker", icon: WorkflowIcon },
  { value: "object_store", label: "File or object store", icon: HardDriveIcon },
  { value: "cache", label: "Cache", icon: ZapIcon },
]

export function containerTypeInfo(type: ContainerType | null | undefined) {
  return CONTAINER_TYPES.find((t) => t.value === type)
}

/** The icon of an element: its container type's if it has one, else its kind's. */
export function elementIcon(
  kind: Kind | undefined,
  containerType?: ContainerType | null
): LucideIcon | undefined {
  return containerTypeInfo(containerType)?.icon ?? kindInfo(kind)?.icon
}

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
    ...elements.filter((e) => e.external === false),
    ...elements.filter((e) => e.external !== false),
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

/**
 * The title of the form for a new element: its kind, except that a software system is an
 * internal or an external one, as the tree calls them.
 */
export function newTitleOf(info: KindInfo, external?: boolean | null): string {
  if (info.kind === "software_system") {
    return external ? "New external system" : "New internal system"
  }
  return `New ${info.singular.toLowerCase()}`
}
