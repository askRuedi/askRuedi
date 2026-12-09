import { describe, expect, it } from "vitest"

import { bookshop, deployedBookshop, group, grouped } from "./testModel"
import { buildTree, pathToRow } from "./tree"

describe("the model as a tree", () => {
  const { model, store, web } = bookshop()

  it("nests containers under their system and components under their container", () => {
    const [, people, systems, external] = buildTree(model, "")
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

  it("carries a container's type, so that its row can show the type's icon", () => {
    const [, , systems] = buildTree(model, "")
    const [webApp, ordersDb] = systems.nodes[0].children
    expect(webApp.containerType).toBeNull()
    expect(ordersDb).toMatchObject({
      label: "Orders DB",
      containerType: "database",
    })
  })

  it("leaves external people under People, told apart by their colour alone", () => {
    const [, people] = buildTree(model, "")
    expect(people.nodes.map((n) => [n.label, n.paletteRow])).toEqual([
      ["Shopper", "externalPerson"],
      ["Support", "person"],
    ])
  })

  it("gives an element's row its palette row: its C4 type, and whether it is external", () => {
    const [, people, systems, external] = buildTree(model, "")
    expect(people.nodes.map((n) => [n.label, n.paletteRow])).toEqual([
      ["Shopper", "externalPerson"],
      ["Support", "person"],
    ])
    expect(systems.nodes[0].paletteRow).toBe("softwareSystem")
    expect(systems.nodes[0].children[0]).toMatchObject({
      label: "Web App",
      paletteRow: "container",
    })
    expect(systems.nodes[0].children[0].children[0]).toMatchObject({
      label: "Basket",
      paletteRow: "component",
    })
    expect(external.nodes[0]).toMatchObject({
      label: "Payment Provider",
      paletteRow: "externalSoftwareSystem",
    })
  })

  it("gives groups, environments and everything deployed no palette row", () => {
    const deployed = deployedBookshop()
    const [groups, , , , deployment] = buildTree(
      grouped(deployed.model, group("Big Bank"), deployed.support),
      ""
    )
    expect(groups.nodes[0].paletteRow).toBeUndefined()
    const [live] = deployment.nodes
    expect(live.type).toBe("environment")
    expect(live.paletteRow).toBeUndefined()
    const aws = live.children[0]
    expect(aws).toMatchObject({ label: "AWS", paletteRow: null })
    const everything: unknown[] = []
    const walk = (nodes: typeof deployment.nodes) =>
      nodes.forEach((n) => {
        if (n.type === "element") everything.push(n.paletteRow)
        walk(n.children)
      })
    walk(live.children)
    // Nodes, the load balancer and the instance of the Web App.
    expect(everything).toEqual([null, null, null, null])
  })

  it("keeps a match and its ancestors when filtering", () => {
    const [, people, systems, external] = buildTree(model, "bask")
    expect(people.nodes).toEqual([])
    expect(external.nodes).toEqual([])
    expect(systems.nodes).toHaveLength(1)
    expect(systems.nodes[0].children.map((n) => n.label)).toEqual(["Web App"])
    expect(systems.nodes[0].children[0].children.map((n) => n.label)).toEqual([
      "Basket",
    ])
  })

  it("filters by technology too, without regard to case", () => {
    const [, , systems] = buildTree(model, "POSTGRES")
    expect(systems.nodes[0].children.map((n) => n.label)).toEqual(["Orders DB"])
  })

  it("offers what may be created inside a row and in a section", () => {
    const [, people, systems, external] = buildTree(model, "")
    expect(people.adds).toEqual([{ label: "Person", to: "?new=person" }])
    expect(systems.adds[0]).toEqual({
      label: "Internal system",
      to: "?new=software_system",
    })
    expect(external.adds).toEqual([
      {
        label: "External system",
        to: "?new=software_system&external=true",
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
    const deployment = buildTree(model, "")[4]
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
  const { model, support, store, web } = bookshop()
  const bank = group("Big Bank")
  const storefront = group("Storefront", store)
  const withGroups = grouped(
    grouped(model, bank, support, store),
    storefront,
    web
  )

  it("lists a group of the workspace once, in its own section at the top, by name only", () => {
    const [groups, people, systems, external] = buildTree(withGroups, "")
    expect(groups).toMatchObject({ id: "groups", title: "Groups" })
    expect(groups.nodes.slice(0, 1)).toEqual([
      {
        key: `group:${bank.id}`,
        type: "group",
        id: bank.id,
        to: `?group=${bank.id}`,
        label: "Big Bank",
        adds: [],
        children: [],
      },
    ])
    // People and systems are plain lists: a member of a group is not inside it.
    expect(people.nodes.map((n) => [n.type, n.label])).toEqual([
      ["element", "Shopper"],
      ["element", "Support"],
    ])
    expect(systems.nodes.map((n) => [n.type, n.label])).toEqual([
      ["element", "Online Store"],
    ])
    expect(external.nodes.map((n) => [n.type, n.label])).toEqual([
      ["element", "Payment Provider"],
    ])
  })

  it("lists a group nobody is in yet among the groups", () => {
    const empty = group("Empty")
    const [groups, people, systems] = buildTree(
      { ...model, groups: [empty] },
      ""
    )
    expect(groups.nodes.map((n) => n.label)).toEqual(["Empty"])
    expect(people.nodes.some((n) => n.type === "group")).toBe(false)
    expect(systems.nodes.some((n) => n.type === "group")).toBe(false)
  })

  it("shows a system's groups as folders inside the system, before the ungrouped containers", () => {
    const [groups, , systems] = buildTree(withGroups, "")
    const inStore = systems.nodes[0].children
    expect(inStore.map((n) => [n.type, n.label])).toEqual([
      ["group", "Storefront"],
      ["element", "Orders DB"],
    ])
    expect(inStore[0].children.map((n) => n.label)).toEqual(["Web App"])
    expect(inStore[0].to).toBe(`?group=${storefront.id}`)
    // Only the workspace's own groups are in the Groups section.
    expect(groups.nodes.map((n) => n.label)).toEqual(["Big Bank"])
  })

  it("shows a group of a system without members under the system", () => {
    const emptyInStore = group("Nothing yet", store)
    const [groups, , systems] = buildTree(
      { ...model, groups: [emptyInStore] },
      ""
    )
    expect(groups.nodes).toEqual([])
    expect(systems.nodes[0].children[0]).toMatchObject({
      type: "group",
      label: "Nothing yet",
      children: [],
    })
  })

  it("finds the rows above a grouped container: its system and its group", () => {
    expect(pathToRow(buildTree(withGroups, ""), `element:${web.id}`)).toEqual([
      `element:${store.id}`,
      `group:${storefront.id}`,
    ])
  })

  it("offers a section's own kind only: a group is added in Groups, not with people or systems", () => {
    const [groups, people, systems, external] = buildTree(withGroups, "")
    expect(people.adds).toEqual([{ label: "Person", to: "?new=person" }])
    expect(groups.adds).toEqual([{ label: "Group", to: "?new=group" }])
    expect(systems.adds).toEqual([
      { label: "Internal system", to: "?new=software_system" },
    ])
    expect(external.adds).toEqual([
      { label: "External system", to: "?new=software_system&external=true" },
    ])
  })

  it("offers to add a group inside a system, and containers inside that group", () => {
    const [, , systems] = buildTree(withGroups, "")
    const storeNode = systems.nodes[0]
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

  it("filters groups by name, and keeps a system's group when one of its members matches", () => {
    expect(buildTree(withGroups, "big")[0].nodes.map((n) => n.label)).toEqual([
      "Big Bank",
    ])
    expect(buildTree(withGroups, "web app")[0].nodes).toEqual([])
    const byMember = buildTree(withGroups, "web app")[2]
    expect(byMember.nodes[0].children.map((n) => n.label)).toEqual([
      "Storefront",
    ])
    const byName = buildTree(withGroups, "storefr")[2]
    expect(byName.nodes[0].children[0]).toMatchObject({
      label: "Storefront",
      children: [],
    })
  })
})

describe("deployment in the tree", () => {
  const { model, live, staging, aws, eks, webInstance } = deployedBookshop()

  it("shows deployment by environment, with instances named after what they instantiate", () => {
    const deployment = buildTree(model, "")[4]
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
    const [, people, systems, external] = buildTree(model, "")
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
    const [inLive] = buildTree(model, "")[4].nodes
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
    const deployment = buildTree(model, "web app")[4]
    expect(deployment.nodes.map((n) => n.label)).toEqual(["Live"])
    expect(
      deployment.nodes[0].children[0].children.map((n) => n.label)
    ).toEqual(["EKS"])
    expect(buildTree(model, "stag")[4].nodes).toMatchObject([
      { label: "Staging", children: [] },
    ])
    expect(
      buildTree(model, "kubern")[4].nodes[0].children[0].children[0].id
    ).toBe(eks.id)
    expect(staging.name).toBe("Staging")
  })
})
