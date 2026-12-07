import { describe, expect, it } from "vitest"

import type { Kind } from "@/api/types"
import {
  canConnect,
  CONTAINER_TYPES,
  elementIcon,
  KINDS,
  kindInfo,
  labelOf,
  newTitleOf,
} from "./kinds"
import { deployedBookshop } from "./testModel"

const STATIC: Kind[] = ["person", "software_system", "container", "component"]
const DEPLOYMENT: Kind[] = [
  "deployment_node",
  "infrastructure_node",
  "software_system_instance",
  "container_instance",
]

/** The table of the design: what Structurizr permits. */
const MAY_POINT_AT: Record<Kind, Kind[]> = {
  person: STATIC,
  software_system: STATIC,
  container: STATIC,
  component: STATIC,
  deployment_node: ["deployment_node"],
  infrastructure_node: DEPLOYMENT,
  software_system_instance: ["infrastructure_node"],
  container_instance: ["infrastructure_node"],
}

describe("what may have a relationship with what", () => {
  it("agrees with the design's table for all 64 pairs", () => {
    const all = [...STATIC, ...DEPLOYMENT]
    expect(KINDS.map((k) => k.kind)).toEqual(all)
    for (const source of all) {
      for (const target of all) {
        expect([source, target, canConnect(source, target)]).toEqual([
          source,
          target,
          MAY_POINT_AT[source].includes(target),
        ])
      }
    }
  })
})

describe("what an element is called in a list", () => {
  const { model, web, webInstance, balancer } = deployedBookshop()

  it("is its path, starting at the environment for a deployment element", () => {
    expect(labelOf(model, web.id)).toBe("Online Store / Web App")
    expect(labelOf(model, balancer.id)).toBe("Live / AWS / Load balancer")
    expect(labelOf(model, webInstance.id)).toBe("Live / AWS / EKS / Web App")
    expect(labelOf(model, "gone")).toBe("")
  })
})

describe("what a container can be", () => {
  it("offers every type once, among them the AI ones, each with an icon of its own", () => {
    const values = CONTAINER_TYPES.map((t) => t.value)
    expect(new Set(values).size).toBe(values.length)
    expect(values).toEqual(
      expect.arrayContaining(["ai_agent", "ai_function", "database"])
    )
    const icons = CONTAINER_TYPES.map((t) => t.icon)
    expect(new Set(icons).size).toBe(icons.length)
    // No type shares an icon with a kind, so that a row says at a glance what it is.
    for (const info of KINDS) expect(icons).not.toContain(info.icon)
  })

  it("shows the type's icon, and the kind's when there is no type", () => {
    const agent = CONTAINER_TYPES.find((t) => t.value === "ai_agent")!
    expect(elementIcon("container", "ai_agent")).toBe(agent.icon)
    expect(elementIcon("container", null)).toBe(
      KINDS.find((k) => k.kind === "container")!.icon
    )
    expect(elementIcon("person")).toBe(KINDS.find((k) => k.kind === "person")!.icon)
  })
})

describe("what the form for a new element is called", () => {
  it("names a software system the way the tree does: internal or external", () => {
    expect(newTitleOf(kindInfo("software_system")!, false)).toBe("New internal system")
    expect(newTitleOf(kindInfo("software_system")!, true)).toBe("New external system")
    expect(newTitleOf(kindInfo("software_system")!)).toBe("New internal system")
    expect(newTitleOf(kindInfo("container")!)).toBe("New container")
    expect(newTitleOf(kindInfo("person")!, true)).toBe("New person")
  })
})
