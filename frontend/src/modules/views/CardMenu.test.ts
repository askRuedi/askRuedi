import { describe, expect, it } from "vitest"

import { referenceOfCard, referenceOfRelationship } from "./CardMenu"
import { containerView } from "./testViews"

describe("the references the canvas copies", () => {
  it("words a card's element as Model does", () => {
    const { web } = containerView()
    expect(referenceOfCard(web, "acme")).toBe(
      `container "Web App" id=${web.id} workspace=acme`
    )
  })

  it("names a relationship by its two ends", () => {
    const { model, r1 } = containerView()
    expect(referenceOfRelationship(model, r1, "acme")).toBe(
      `relationship "Shopper → Web App" id=${r1.id} workspace=acme`
    )
  })
})
