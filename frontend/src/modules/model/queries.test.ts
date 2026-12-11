import { describe, expect, it } from "vitest"

import { updateBodyOf } from "./queries"
import { deployedBookshop } from "./testModel"

describe("what an update sends", () => {
  const d = deployedBookshop()

  it("leaves out an instance's name and description, which follow what it instantiates", () => {
    // The name the form read may be out of date: the container may have been renamed since.
    const body = updateBodyOf({ ...d.webInstance, name: "Old name", version: 4 })
    expect(body).not.toHaveProperty("name")
    expect(body).not.toHaveProperty("description")
    expect(body).toMatchObject({ parent: d.eks.id, instanceOf: d.web.id, version: 4 })
  })

  it("sends everything else as it is", () => {
    const body = updateBodyOf({ ...d.web, name: "Storefront" })
    expect(body).toMatchObject({ name: "Storefront", parent: d.store.id, technologies: ["tech:react"] })
    // The names follow the ids, so they are not sent back.
    expect(body).not.toHaveProperty("technology")
  })
})
