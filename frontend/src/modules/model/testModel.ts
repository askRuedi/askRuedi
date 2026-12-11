import type {
  DeploymentEnvironment,
  Element,
  Group,
  Kind,
  Model,
  Relationship,
} from "@/api/types"

/**
 * The ids a builder gives the technologies named in a text, as the API would send them
 * beside it: `tech:` and the name in lower case.
 */
export const technologyIds = (text?: string | null): string[] =>
  text ? text.split(", ").map((name) => `tech:${name.toLowerCase()}`) : []

/** Builders for the models the tests work on. Not part of the app. */
let counter = 0

export function element(
  kind: Kind,
  name: string,
  more: Partial<Element> = {}
): Element {
  counter += 1
  const topLevel = kind === "person" || kind === "software_system"
  return {
    id: `${kind}-${counter}`,
    workspace: "acme",
    kind,
    name,
    description: null,
    technology: null,
    containerType: null,
    external: topLevel ? false : null,
    parent: null,
    group: null,
    environment: null,
    instances: null,
    instanceOf: null,
    createdAt: "2026-12-06T10:00:00Z",
    updatedAt: "2026-12-06T10:00:00Z",
    version: 1,
    ...more,
    technologies: more.technologies ?? technologyIds(more.technology),
  }
}

/** A group of the workspace, or of `parent`'s children. */
export function group(name: string, parent?: Element): Group {
  counter += 1
  return {
    id: `group-${counter}`,
    workspace: "acme",
    parent: parent?.id ?? null,
    name,
    colour: null,
    createdAt: "2026-12-06T10:00:00Z",
    updatedAt: "2026-12-06T10:00:00Z",
    version: 1,
  }
}

export function environment(name: string): DeploymentEnvironment {
  counter += 1
  return {
    id: `environment-${counter}`,
    workspace: "acme",
    name,
    description: null,
    createdAt: "2026-12-06T10:00:00Z",
    updatedAt: "2026-12-06T10:00:00Z",
    version: 1,
  }
}

/** The model with some of its elements put into a group. */
export function grouped(
  model: Model,
  into: Group,
  ...members: Element[]
): Model {
  const ids = new Set(members.map((m) => m.id))
  return {
    ...model,
    groups: model.groups.includes(into)
      ? model.groups
      : [...model.groups, into],
    elements: model.elements.map((e) =>
      ids.has(e.id) ? { ...e, group: into.id } : e
    ),
  }
}

export function relationship(
  source: Element,
  target: Element,
  more: Partial<Relationship> = {}
): Relationship {
  counter += 1
  return {
    id: `relationship-${counter}`,
    workspace: "acme",
    source: source.id,
    target: target.id,
    description: null,
    technology: null,
    createdAt: "2026-12-06T10:00:00Z",
    updatedAt: "2026-12-06T10:00:00Z",
    version: 1,
    ...more,
    technologies: more.technologies ?? technologyIds(more.technology),
  }
}

/** A small bookshop: two people, a system with a container and a component, an external system. */
export function bookshop() {
  const shopper = element("person", "Shopper", { external: true })
  const support = element("person", "Support")
  const store = element("software_system", "Online Store")
  const web = element("container", "Web App", {
    parent: store.id,
    technology: "React",
  })
  const basket = element("component", "Basket", { parent: web.id })
  const database = element("container", "Orders DB", {
    parent: store.id,
    technology: "PostgreSQL",
    containerType: "database",
  })
  const payments = element("software_system", "Payment Provider", {
    external: true,
  })
  const buys = relationship(shopper, web, {
    description: "Buys books",
    technology: "HTTPS",
  })
  const stores = relationship(web, database, {
    description: "Reads and writes",
    technology: "JDBC",
  })
  const pays = relationship(basket, payments, { description: "Charges cards" })
  const model: Model = {
    elements: [shopper, support, store, payments, web, database, basket],
    relationships: [buys, stores, pays],
    groups: [],
    deploymentEnvironments: [],
  }
  return {
    model,
    shopper,
    support,
    store,
    web,
    basket,
    database,
    payments,
    buys,
    stores,
    pays,
  }
}

/** The bookshop running in two environments: Live has nested nodes, an instance and a load balancer. */
export function deployedBookshop() {
  const shop = bookshop()
  const live = environment("Live")
  const staging = environment("Staging")
  const inLive = { environment: live.id }
  const aws = element("deployment_node", "AWS", { ...inLive, instances: "1" })
  const eks = element("deployment_node", "EKS", {
    ...inLive,
    parent: aws.id,
    technology: "Kubernetes",
    instances: "3",
  })
  const balancer = element("infrastructure_node", "Load balancer", {
    ...inLive,
    parent: aws.id,
    technology: "ALB",
  })
  const webInstance = element("container_instance", "Web App", {
    ...inLive,
    parent: eks.id,
    instanceOf: shop.web.id,
  })
  const laptop = element("deployment_node", "Laptop", {
    environment: staging.id,
    instances: "1",
  })
  const forwards = relationship(balancer, webInstance, {
    description: "Forwards requests to",
  })
  const model: Model = {
    ...shop.model,
    elements: [...shop.model.elements, aws, eks, laptop, balancer, webInstance],
    relationships: [...shop.model.relationships, forwards],
    deploymentEnvironments: [live, staging],
  }
  return {
    ...shop,
    model,
    live,
    staging,
    aws,
    eks,
    balancer,
    webInstance,
    laptop,
    forwards,
  }
}
