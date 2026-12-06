import { describe, expect, it } from "vitest"

import type { Kind } from "@/api/types"
import { canConnect, KINDS, labelOf } from "./kinds"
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
