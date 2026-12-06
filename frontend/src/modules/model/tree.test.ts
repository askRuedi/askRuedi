import { describe, expect, it } from "vitest"

import { bookshop, deployedBookshop, group, grouped } from "./testModel"
import { buildTree } from "./tree"

describe("the model as a tree", () => {
  const { model, store, web } = bookshop()

  it("nests containers under their system and components under their container", () => {
    const [people, systems, external] = buildTree(model, "")
    expect(people.title).toBe("People")
    expect(people.nodes.map((n) => n.label)).toEqual(["Shopper", "Support"])
    expect(systems.title).toBe("Internal systems")
    expect(systems.nodes.map((n) => n.label)).toEqual(["Online Store"])
    expect(systems.nodes[0].children.map((n) => n.label)).toEqual([
      "Web App",
      "Orders DB",
    ])
    expect(systems.nodes[0].children[0]).toMatchObject({
      type: "element",
      kind: "container",
      label: "Web App",
      hint: "React",
    })
    expect(systems.nodes[0].children[0].children[0].label).toBe("Basket")
    expect(external.title).toBe("External systems")
    expect(external.nodes.map((n) => n.label)).toEqual(["Payment Provider"])
  })

  it("marks external people and leaves them under People", () => {
    const [people] = buildTree(model, "")
    expect(people.nodes[0]).toMatchObject({ label: "Shopper", external: true })
    expect(people.nodes[1].external).toBeFalsy()
  })

  it("keeps a match and its ancestors when filtering", () => {
    const [people, systems, external] = buildTree(model, "bask")
    expect(people.nodes).toEqual([])
    expect(external.nodes).toEqual([])
    expect(systems.nodes).toHaveLength(1)
    expect(systems.nodes[0].children.map((n) => n.label)).toEqual(["Web App"])
    expect(systems.nodes[0].children[0].children.map((n) => n.label)).toEqual([
      "Basket",
    ])
  })

  it("filters by technology too, without regard to case", () => {
    const [, systems] = buildTree(model, "POSTGRES")
    expect(systems.nodes[0].children.map((n) => n.label)).toEqual(["Orders DB"])
  })

  it("offers what may be created inside a row and in a section", () => {
    const [people, systems, external] = buildTree(model, "")
    expect(people.adds).toEqual([{ label: "Person", to: "?new=person" }])
    expect(systems.adds[0]).toEqual({
      label: "Internal system",
      to: "?new=software_system",
    })
    expect(external.adds).toEqual([
      {
        label: "External system",
        to: "?new=software_system&location=external",
      },
    ])
    expect(systems.nodes[0].adds).toEqual([
      { label: "Container", to: `?new=container&parent=${store.id}` },
      { label: "Group", to: `?new=group&parent=${store.id}` },
    ])
    expect(systems.nodes[0].children[0].adds).toEqual([
      { label: "Component", to: `?new=component&parent=${web.id}` },
      { label: "Group", to: `?new=group&parent=${web.id}` },
    ])
    expect(people.nodes[0].adds).toEqual([])
    // A component holds nothing.
    expect(systems.nodes[0].children[0].children[0].adds).toEqual([])
  })

  it("has a deployment section even when nothing is deployed", () => {
    const deployment = buildTree(model, "")[3]
    expect(deployment).toMatchObject({
      id: "deployment",
      title: "Deployment environments",
      nodes: [],
    })
    expect(deployment.adds).toEqual([
      { label: "Deployment environment", to: "?new=environment" },
    ])
  })

  it("gives every row a key of its own", () => {
    const keys: string[] = []
    const walk = (nodes: ReturnType<typeof buildTree>[number]["nodes"]) =>
      nodes.forEach((n) => {
        keys.push(n.key)
        walk(n.children)
      })
    buildTree(model, "").forEach((section) => walk(section.nodes))
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toHaveLength(model.elements.length)
  })
})

describe("groups in the tree", () => {
  const { model, support, store, web, payments } = bookshop()
  const bank = group("Big Bank")
  const storefront = group("Storefront", store)
  const withGroups = grouped(
    grouped(model, bank, support, store),
    storefront,
    web
  )

  it("puts members inside their group and shows a workspace group in every section it has members in", () => {
    const [people, systems, external] = buildTree(withGroups, "")
    expect(people.nodes.map((n) => [n.type, n.label])).toEqual([
      ["group", "Big Bank"],
      ["element", "Shopper"],
    ])
    expect(people.nodes[0].children.map((n) => n.label)).toEqual(["Support"])
    expect(systems.nodes).toHaveLength(1)
    expect(systems.nodes[0]).toMatchObject({ type: "group", label: "Big Bank" })
    expect(systems.nodes[0].children.map((n) => n.label)).toEqual([
      "Online Store",
    ])
    expect(external.nodes.some((n) => n.type === "group")).toBe(false)
    expect(external.nodes.map((n) => n.label)).toEqual(["Payment Provider"])
  })

  it("shows a workspace group under external systems when it has members there", () => {
    const [, , external] = buildTree(grouped(withGroups, bank, payments), "")
    expect(external.nodes[0]).toMatchObject({
      type: "group",
      label: "Big Bank",
    })
    expect(external.nodes[0].children.map((n) => n.label)).toEqual([
      "Payment Provider",
    ])
  })

  it("groups the containers of a system, before the ungrouped ones", () => {
    const [, systems] = buildTree(withGroups, "")
    const inStore = systems.nodes[0].children[0].children
    expect(inStore.map((n) => [n.type, n.label])).toEqual([
      ["group", "Storefront"],
      ["element", "Orders DB"],
    ])
    expect(inStore[0].children.map((n) => n.label)).toEqual(["Web App"])
  })

  it("shows a group without members under software systems, or under its parent", () => {
    const empty = group("Empty")
    const emptyInStore = group("Nothing yet", store)
    const [people, systems] = buildTree(
      { ...model, groups: [empty, emptyInStore] },
      ""
    )
    expect(people.nodes.map((n) => n.label)).not.toContain("Empty")
    expect(systems.nodes.map((n) => n.label)).toEqual(["Empty", "Online Store"])
    expect(systems.nodes[1].children[0]).toMatchObject({
      type: "group",
      label: "Nothing yet",
      children: [],
    })
  })

  it("shows a group of people only under People, not as an empty row under internal systems", () => {
    const customers = group("Customers")
    const [people, systems, external] = buildTree(
      grouped(model, customers, support),
      ""
    )
    expect(people.nodes[0]).toMatchObject({ type: "group", label: "Customers" })
    expect(systems.nodes.map((n) => n.label)).toEqual(["Online Store"])
    expect(external.nodes.map((n) => n.label)).toEqual(["Payment Provider"])
  })

  it("gives a group shown twice two keys and one id", () => {
    const [people, systems] = buildTree(withGroups, "")
    expect(people.nodes[0].id).toBe(bank.id)
    expect(systems.nodes[0].id).toBe(bank.id)
    expect(people.nodes[0].key).not.toBe(systems.nodes[0].key)
  })

  it("offers to add a group where groups can be, and members inside a group", () => {
    const [people, systems] = buildTree(withGroups, "")
    expect(systems.adds).toEqual([
      { label: "Internal system", to: "?new=software_system" },
      { label: "Group", to: "?new=group" },
    ])
    expect(people.nodes[0].adds).toEqual([
      { label: "Person", to: `?new=person&group=${bank.id}` },
    ])
    expect(systems.nodes[0].adds).toEqual([
      { label: "Internal system", to: `?new=software_system&group=${bank.id}` },
    ])
    const storeNode = systems.nodes[0].children[0]
    expect(storeNode.adds).toEqual([
      { label: "Container", to: `?new=container&parent=${store.id}` },
      { label: "Group", to: `?new=group&parent=${store.id}` },
    ])
    expect(storeNode.children[0].adds).toEqual([
      {
        label: "Container",
        to: `?new=container&parent=${store.id}&group=${storefront.id}`,
      },
    ])
  })

  it("keeps a group when the filter matches its name or one of its members", () => {
    const byMember = buildTree(withGroups, "web app")[1]
    expect(byMember.nodes[0].label).toBe("Big Bank")
    expect(byMember.nodes[0].children[0].children.map((n) => n.label)).toEqual([
      "Storefront",
    ])
    const byName = buildTree(withGroups, "storefr")[1]
    expect(byName.nodes[0].children[0].children[0]).toMatchObject({
      label: "Storefront",
      children: [],
    })
  })
})

describe("deployment in the tree", () => {
  const { model, live, staging, aws, eks, webInstance } = deployedBookshop()

  it("shows deployment by environment, with instances named after what they instantiate", () => {
    const deployment = buildTree(model, "")[3]
    expect(deployment.nodes.map((n) => [n.type, n.label])).toEqual([
      ["environment", "Live"],
      ["environment", "Staging"],
    ])
    const [inLive] = deployment.nodes
    expect(inLive.id).toBe(live.id)
    expect(inLive.children.map((n) => n.label)).toEqual(["AWS"])
    const [awsNode] = inLive.children
    expect(awsNode.children.map((n) => [n.kind, n.label])).toEqual([
      ["deployment_node", "EKS"],
      ["infrastructure_node", "Load balancer"],
    ])
    expect(awsNode.children[0]).toMatchObject({ hint: "Kubernetes × 3" })
    expect(awsNode.children[1]).toMatchObject({ hint: "ALB" })
    expect(awsNode.hint).toBeUndefined()
    expect(awsNode.children[0].children[0]).toMatchObject({
      id: webInstance.id,
      kind: "container_instance",
      label: "Web App",
    })
    expect(deployment.nodes[1].children.map((n) => n.label)).toEqual(["Laptop"])
  })

  it("keeps deployment out of the other sections", () => {
    const [people, systems, external] = buildTree(model, "")
    const labels = [people, systems, external].flatMap((s) =>
      s.nodes.map((n) => n.label)
    )
    expect(labels).toEqual([
      "Shopper",
      "Support",
      "Online Store",
      "Payment Provider",
    ])
  })

  it("offers what a deployment can hold", () => {
    const [inLive] = buildTree(model, "")[3].nodes
    expect(inLive.adds).toEqual([
      {
        label: "Deployment node",
        to: `?new=deployment_node&environment=${live.id}`,
      },
    ])
    expect(inLive.children[0].adds).toEqual([
      { label: "Deployment node", to: `?new=deployment_node&parent=${aws.id}` },
      {
        label: "Infrastructure node",
        to: `?new=infrastructure_node&parent=${aws.id}`,
      },
      {
        label: "Software system instance",
        to: `?new=software_system_instance&parent=${aws.id}`,
      },
      {
        label: "Container instance",
        to: `?new=container_instance&parent=${aws.id}`,
      },
    ])
    // An instance and an infrastructure node hold nothing.
    expect(inLive.children[0].children[0].children[0].adds).toEqual([])
    expect(inLive.children[0].children[1].adds).toEqual([])
  })

  it("filters deployment like the rest: a match keeps its ancestors and its environment", () => {
    const deployment = buildTree(model, "web app")[3]
    expect(deployment.nodes.map((n) => n.label)).toEqual(["Live"])
    expect(
      deployment.nodes[0].children[0].children.map((n) => n.label)
    ).toEqual(["EKS"])
    expect(buildTree(model, "stag")[3].nodes).toMatchObject([
      { label: "Staging", children: [] },
    ])
    expect(
      buildTree(model, "kubern")[3].nodes[0].children[0].children[0].id
    ).toBe(eks.id)
    expect(staging.name).toBe("Staging")
  })
})
