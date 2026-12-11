import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { BoxesIcon, LayoutDashboardIcon } from "lucide-react"
import { describe, expect, it } from "vitest"

import { SidebarProvider } from "@/components/ui/sidebar"
import { DeletionNotes } from "./DeletionNotes"
import { DetailSections } from "./DetailSections"
import { modulePath, sectionsFor, type RuediModule } from "./module"
import { ModulesContext } from "./ModulesContext"
import { Rail } from "./Rail"

const Nothing = () => null

const model: RuediModule = {
  id: "model",
  label: "Model",
  icon: BoxesIcon,
  List: Nothing,
  Main: Nothing,
  Details: Nothing,
}

// A second module, as Views will be: its own rail entry and a section in an element's details.
const views: RuediModule = {
  id: "views",
  label: "Views",
  icon: LayoutDashboardIcon,
  List: Nothing,
  Main: Nothing,
  Details: Nothing,
  detailSections: [
    {
      subject: "element",
      title: "In views",
      Section: ({ workspace, subjectId }) => (
        <p>{`views of ${subjectId} in ${workspace}`}</p>
      ),
    },
  ],
}

describe("a module's address", () => {
  it("is the workspace followed by the module", () => {
    expect(modulePath("acme", "model")).toBe("/w/acme/model")
    expect(modulePath("a b", "views")).toBe("/w/a%20b/views")
  })
})

describe("the rail", () => {
  it("has one entry per module, each leading to that module in the workspace", () => {
    const html = renderToString(
      <MemoryRouter initialEntries={["/w/acme/model"]}>
        <SidebarProvider>
          <Rail workspace="acme" modules={[model, views]} />
        </SidebarProvider>
      </MemoryRouter>
    )
    expect(html).toContain('href="/w/acme/model"')
    expect(html).toContain('href="/w/acme/views"')
    expect(html).toContain("Model")
    expect(html).toContain("Views")
  })

  it("marks the module the address names as the current one", () => {
    const html = renderToString(
      <MemoryRouter initialEntries={["/w/acme/views"]}>
        <SidebarProvider>
          <Rail workspace="acme" modules={[model, views]} />
        </SidebarProvider>
      </MemoryRouter>
    )
    expect(html).toMatch(/aria-current="page"[^>]*href="\/w\/acme\/views"/)
    expect(html).not.toMatch(/aria-current="page"[^>]*href="\/w\/acme\/model"/)
  })
})

describe("sections in the details pane", () => {
  const details = (modules: RuediModule[], subject: string) =>
    renderToString(
      <ModulesContext value={modules}>
        <DetailSections workspace="acme" subject={subject} subjectId="e1" />
      </ModulesContext>
    )

  it("shows what another module adds for that kind of thing", () => {
    const html = details([model, views], "element")
    expect(html).toContain("In views")
    expect(html).toContain("views of e1 in acme")
  })

  it("shows nothing when no module adds a section", () => {
    expect(details([model], "element")).toBe("")
  })

  it("leaves out sections meant for another kind of thing", () => {
    expect(details([model, views], "decision")).toBe("")
    expect(sectionsFor([model, views], "element")).toHaveLength(1)
    expect(sectionsFor([model, views], "decision")).toHaveLength(0)
  })
})

describe("notes in a delete confirmation", () => {
  // As Views will be: it knows what its own things lose when the element goes.
  const withNote: RuediModule = {
    ...views,
    deletionNotes: [
      {
        subject: "element",
        Note: ({ workspace, subjectIds }) => (
          <span>{`${subjectIds.length} views go in ${workspace}`}</span>
        ),
      },
    ],
  }
  const notes = (modules: RuediModule[], subject: string) =>
    renderToString(
      <ModulesContext value={modules}>
        <DeletionNotes
          workspace="acme"
          subject={subject}
          subjectIds={["e1", "e2"]}
        />
      </ModulesContext>
    )

  it("shows the note a module has for that kind of thing, with the ids that go", () => {
    expect(notes([model, withNote], "element")).toContain("2 views go in acme")
  })

  it("shows nothing for another kind of thing, or when no module has a note", () => {
    expect(notes([model, withNote], "decision")).toBe("")
    expect(notes([model, views], "element")).toBe("")
  })
})
