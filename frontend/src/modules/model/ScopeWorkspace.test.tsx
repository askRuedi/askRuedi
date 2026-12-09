import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { BoxesIcon } from "lucide-react"
import { describe, expect, it } from "vitest"

import type { Element } from "@/api/types"
import type { RuediModule } from "@/shell/module"
import { ModulesContext } from "@/shell/ModulesContext"
import { propertiesOf } from "./OverviewTab"
import { ScopeWorkspace, subtitleOf } from "./ScopeWorkspace"
import { bookshop, deployedBookshop } from "./testModel"
import type { Selection } from "./useModel"

const Nothing = () => null
/** A module that adds a tab, a figure and an action to an element, as Views does. */
const views: RuediModule = {
  id: "views",
  label: "Views",
  icon: BoxesIcon,
  List: Nothing,
  Main: Nothing,
  Details: Nothing,
  detailSections: [
    {
      subject: "element",
      title: "Views",
      place: "tab",
      Section: ({ subjectId }) => <p>{`views of ${subjectId}`}</p>,
    },
    {
      subject: "element",
      title: "Views",
      place: "actions",
      Section: () => <button>Open in Views</button>,
    },
    {
      subject: "element",
      title: "Views",
      place: "metrics",
      Section: () => <p>Scoped views</p>,
    },
  ],
}

const shop = bookshop()
const { model, store, web, basket, shopper, database, buys } = shop

function render(
  scope: Element,
  more: {
    tab?: string
    selection?: Selection
    model?: typeof model
  } = {}
) {
  return renderToString(
    <ModulesContext value={[views]}>
      <MemoryRouter>
        <ScopeWorkspace
          workspace="acme"
          model={more.model ?? model}
          scope={scope}
          tab={more.tab ?? null}
          selection={more.selection ?? { type: "none" }}
        />
      </MemoryRouter>
    </ModulesContext>
    // React marks where two pieces of text meet; the tests read the text.
  ).replaceAll("<!-- -->", "")
}

/** The tab that is selected, by its text. */
const selectedTab = (html: string) =>
  html.match(/aria-selected="true"[^>]*>([^<]*)</)?.[1]

describe("the workspace of a scope", () => {
  it("heads a system with its path, name and kind, and what other modules can do with it", () => {
    const html = render(web)
    expect(html).toContain("Internal systems")
    expect(html).toContain(`href="/?scope=${store.id}"`)
    expect(html).toContain("Web App</h1>")
    expect(html).toContain("Open in Views")
    expect(subtitleOf(store)).toBe("Software system · Internal")
    expect(subtitleOf(database)).toBe("Container · Database")
    expect(subtitleOf(shopper)).toBe("Person · External")
  })

  it("opens every scope on its overview, the first of its tabs", () => {
    const html = render(store)
    expect(selectedTab(html)).toBe("Overview")
    // Overview, then what is inside, the relationships and what modules add.
    expect(
      [...html.matchAll(/role="tab"[^>]*>([^<]*)</g)].map((m) => m[1])
    ).toEqual(["Overview", "Elements (2)", "Relationships (0)", "Views"])
    expect(selectedTab(render(basket))).toBe("Overview")
    expect(selectedTab(render(database))).toBe("Overview")
  })

  it("lists a system's direct containers, counted from the model", () => {
    const html = render(store, { tab: "elements" })
    expect(selectedTab(html)).toBe("Elements (2)")
    expect(html).toContain("Web App")
    expect(html).toContain("Orders DB")
    // A component sits deeper: it is not a row of the system.
    expect(html).not.toContain("Basket")
    expect(html).toContain("Add container")
    expect(html).toContain("2 containers")
  })

  it("inspects a row without leaving the scope, and opens it on request", () => {
    // As a link from Views arrives: an element selected, no tab named.
    const html = render(store, {
      selection: { type: "element", element: web },
    })
    expect(selectedTab(html)).toBe("Elements (2)")
    expect(html).toContain(
      `href="/?scope=${store.id}&amp;tab=elements&amp;element=${web.id}"`
    )
    expect(html).toContain('aria-label="Open Web App"')
    expect(html).toContain("2 containers · 1 selected")
  })

  it("has no Elements tab for a leaf", () => {
    const html = render(basket, { tab: "relationships" })
    expect(html).not.toContain("Elements (")
    expect(selectedTab(html)).toBe("Relationships (1)")
    expect(html).toContain("Charges cards")
    expect(html).not.toContain("Include descendants")
  })

  it("shows the tab the address asks for, and falls back when the scope has no such tab", () => {
    expect(selectedTab(render(store, { tab: "relationships" }))).toBe(
      "Relationships (0)"
    )
    expect(selectedTab(render(store, { tab: "views" }))).toBe("Views")
    expect(render(store, { tab: "views" })).toContain(`views of ${store.id}`)
    expect(selectedTab(render(basket, { tab: "elements" }))).toBe("Overview")
  })

  it("shows a selected relationship among the relationships, unless a tab is named", () => {
    const selection: Selection = { type: "relationship", relationship: buys }
    expect(selectedTab(render(web, { selection }))).toBe("Relationships (2)")
    // One picked in the details of a row keeps the tab that is open.
    expect(selectedTab(render(web, { selection, tab: "elements" }))).toBe(
      "Elements (1)"
    )
  })

  it("summarises the scope from the model: figures, properties and what modules add", () => {
    const html = render(store)
    expect(html).toContain("Direct containers")
    expect(html).toContain("Scoped views")
    expect(html).toContain("Edit in details")
    expect(propertiesOf(model, web)).toEqual([
      ["Name", "Web App"],
      ["C4 kind", "Container"],
      ["Type", "Container"],
      ["Technologies", "React"],
      ["Description", "—"],
      ["Parent", "Online Store"],
    ])
    expect(propertiesOf(model, shopper)).toContainEqual(["Scope", "External"])
    expect(propertiesOf(model, store)).toContainEqual([
      "Parent",
      "Workspace root",
    ])
  })

  it("gives a deployment node its own children and no tab from the static views", () => {
    const deployed = deployedBookshop()
    const html = render(deployed.aws, {
      model: deployed.model,
      tab: "elements",
    })
    expect(selectedTab(html)).toBe("Elements (2)")
    expect(html).toContain("Live")
    expect(html).not.toContain("Open in Views")
    expect(html).not.toContain(">Views<")
  })
})

describe("a scope's relationships beside the lists across the workspace", () => {
  it("are filtered by direction, also while the scope has none", () => {
    // The support person has no relationship: the table is still one about a scope.
    const html = render(shop.support, { tab: "relationships" })
    expect(html).toContain("Filter by direction")
    expect(html).not.toContain("Filter by source")
  })
})
