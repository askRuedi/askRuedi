import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { PALETTE } from "./c4Colour"
import { ModelTree } from "./ModelTree"
import { bookshop, group, grouped } from "./testModel"
import { buildTree } from "./tree"

const { model, store, web, basket } = bookshop()
const nothing = () => {}
const copied = () => Promise.resolve()

function render(props: Partial<Parameters<typeof ModelTree>[0]> = {}) {
  return renderToString(
    <MemoryRouter>
      <ModelTree
        sections={buildTree(model, "")}
        selectedKey={null}
        filtering={false}
        onDelete={nothing}
        onCopy={copied}
        {...props}
      />
    </MemoryRouter>
  )
}

describe("the model tree", () => {
  it("shows every section and row, each row a link to its element", () => {
    const html = render()
    for (const text of ["People", "Internal systems", "External systems"]) {
      expect(html).toContain(text)
    }
    expect(html).toContain(`href="/?scope=${web.id}"`)
    expect(html).toContain("Basket")
    expect(html).toContain('aria-label="Elements"')
  })

  it("marks the selected row", () => {
    const html = render({ selectedKey: `element:${web.id}` })
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
    expect(html).toMatch(
      new RegExp(
        `aria-current="true"[^>]*href="/\\?scope=${web.id}"|href="/\\?scope=${web.id}"[^>]*aria-current="true"`
      )
    )
  })

  it("hides what is inside a folded row", () => {
    const html = render({ defaultCollapsed: [`element:${store.id}`] })
    expect(html).toContain("Online Store")
    expect(html).not.toContain("Web App")
    expect(html).not.toContain("Basket")
  })

  it("shows a folded branch's match while filtering", () => {
    const html = render({
      sections: buildTree(model, "bask"),
      filtering: true,
      defaultCollapsed: [`element:${store.id}`, `element:${web.id}`],
    })
    expect(html).toContain(`href="/?scope=${basket.id}"`)
  })

  it("puts a row's icon on a small tile filled in the element's colours", () => {
    const html = render()
    /** The link of the row with this name. */
    const row = (name: string) =>
      html.match(new RegExp(`<a[^>]*>(?:(?!</a>).)*?>${name}</span>`, "s"))![0]
    expect(row("Shopper")).toContain(PALETTE.externalPerson.className)
    expect(row("Support")).toContain(PALETTE.person.className)
    expect(row("Online Store")).toContain(PALETTE.softwareSystem.className)
    expect(row("Web App")).toContain(PALETTE.container.className)
    expect(row("Basket")).toContain(PALETTE.component.className)
    expect(row("Payment Provider")).toContain(
      PALETTE.externalSoftwareSystem.className
    )
  })

  it("puts no tag behind an external person: the colour of the tile says it", () => {
    expect(render()).not.toMatch(/>ext</)
  })

  it("offers to add inside a row, to copy a reference and to delete", () => {
    const html = render()
    // A system can hold containers and groups: its + opens a menu.
    expect(html).toContain('aria-label="Add to Online Store"')
    expect(html).toContain('aria-label="Copy a reference to Online Store"')
    expect(html).toContain('aria-label="Delete Online Store"')
    expect(html).toContain('aria-label="Add person"')
    // So does each section: its own kind, straight to the form.
    expect(html).toContain('aria-label="Add internal system"')
    expect(html).toContain('aria-label="Add external system"')
    expect(html).not.toContain('aria-label="Add to Internal systems"')
  })

  it("shows a system's group as a folder inside the system, with its members inside it", () => {
    const storefront = group("Storefront", store)
    const html = render({
      sections: buildTree(grouped(model, storefront, web), ""),
      selectedKey: `group:${storefront.id}`,
    })
    expect(html).toContain(`href="/?group=${storefront.id}"`)
    expect(html.match(/>Storefront</g)).toHaveLength(1)
    expect(html.indexOf(">Online Store<")).toBeLessThan(
      html.indexOf(">Storefront<")
    )
    expect(html.indexOf(">Storefront<")).toBeLessThan(html.indexOf(">Web App<"))
    expect(html).toContain('aria-label="Fold Storefront"')
    expect(html).toContain('aria-label="Add container to Storefront"')
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
  })

  it("shows the workspace's groups first, by name, with a + only on the section", () => {
    const bank = group("Big Bank")
    const html = render({
      sections: buildTree(grouped(model, bank, store), ""),
    })
    expect(html.indexOf(">Groups<")).toBeLessThan(html.indexOf(">People<"))
    expect(html).toContain(`href="/?group=${bank.id}"`)
    expect(html).toContain('aria-label="Add group"')
    expect(html).not.toContain('aria-label="Add to Big Bank"')
    expect(html).not.toMatch(/aria-label="Add [^"]* to Big Bank"/)
  })

  it("says so when a section is empty or nothing matches", () => {
    expect(
      render({
        sections: buildTree(
          {
            elements: [],
            relationships: [],
            groups: [],
            deploymentEnvironments: [],
          },
          ""
        ),
      })
    ).toContain("None yet")
    expect(
      render({ sections: buildTree(model, "zzz"), filtering: true })
    ).toContain("No match")
  })

  it("marks the scope apart from what is inspected inside it, and names a menu for each row", () => {
    const html = render({
      scopeKey: `element:${store.id}`,
      selectedKey: `element:${web.id}`,
    })
    expect(html).toMatch(
      new RegExp(`aria-current="page"[^>]*href="/\\?scope=${store.id}"`)
    )
    expect(html).toMatch(
      new RegExp(`aria-current="true"[^>]*href="/\\?scope=${web.id}"`)
    )
    expect(html).toContain('aria-label="More actions for Web App"')
  })

  it("unfolds the rows above what the address points at", () => {
    const html = render({
      defaultCollapsed: [`element:${store.id}`, `element:${web.id}`],
      selectedKey: `element:${basket.id}`,
    })
    expect(html).toContain("Basket")
  })
})
