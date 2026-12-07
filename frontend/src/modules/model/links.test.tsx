import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { SelectionLinks } from "./links"
import { Relationships } from "./Relationships"
import { bookshop } from "./testModel"

const { model, web, buys } = bookshop()

const render = (
  write?: (
    target: Parameters<React.ContextType<typeof SelectionLinks>>[0]
  ) => string
) => {
  const page = (
    <MemoryRouter>
      <Relationships model={model} element={web} />
    </MemoryRouter>
  )
  return renderToString(
    write ? (
      <SelectionLinks.Provider value={write}>{page}</SelectionLinks.Provider>
    ) : (
      page
    )
  )
}

describe("the links of a form's selections", () => {
  it("are Model's own addresses when nobody says otherwise", () => {
    const html = render()
    expect(html).toContain(`href="/?relationship=${buys.id}"`)
    expect(html).toContain(`href="/?new=relationship&amp;source=${web.id}"`)
  })

  it("are written by the host that provides a way to write them", () => {
    const html = render((target) =>
      "relationship" in target
        ? `/x/${target.relationship}`
        : "newRelationshipFrom" in target
          ? `/x/new/${target.newRelationshipFrom}`
          : `/x/${target.element}`
    )
    expect(html).toContain(`href="/x/${buys.id}"`)
    expect(html).toContain(`href="/x/new/${web.id}"`)
    expect(html).not.toContain("?relationship=")
  })
})
