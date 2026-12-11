import { describe, expect, it } from "vitest"

import type { Model } from "@/api/types"
import { element, relationship } from "./testModel"
import { ownersOf, systemsOf } from "./TechnologyUsage"

describe("what a technology touches", () => {
  const customer = element("person", "Customer", { technology: "HTTPS" })
  const shop = element("software_system", "Shop")
  const api = element("container", "API", {
    parent: shop.id,
    technology: "Kotlin",
  })
  const repo = element("component", "Repo", {
    parent: api.id,
    technology: "Kotlin",
  })
  const warehouse = element("software_system", "Warehouse")
  const mail = element("software_system", "Mail", { external: true })
  const m: Model = {
    elements: [customer, shop, api, repo, warehouse, mail],
    relationships: [
      relationship(customer, api, { technology: "HTTPS" }),
      relationship(api, mail, { technology: "SMTP" }),
      relationship(warehouse, api, { technology: "Kafka" }),
    ],
    groups: [],
    deploymentEnvironments: [],
  }

  it("is owned directly by elements and relationships", () => {
    const owners = ownersOf(m, "tech:https")
    expect(owners.elements).toEqual([customer])
    expect(owners.relationships).toHaveLength(1)
  })

  it("counts each software system once, through what it holds", () => {
    expect(systemsOf(m, "tech:kotlin")).toEqual(new Set([shop.id]))
  })

  it("counts the systems at both ends of a relationship, external ones too, and no person", () => {
    expect(systemsOf(m, "tech:smtp")).toEqual(new Set([shop.id, mail.id]))
    expect(systemsOf(m, "tech:kafka")).toEqual(new Set([warehouse.id, shop.id]))
    expect(systemsOf(m, "tech:https")).toEqual(new Set([shop.id]))
    expect(systemsOf(m, "tech:none")).toEqual(new Set())
  })
})
