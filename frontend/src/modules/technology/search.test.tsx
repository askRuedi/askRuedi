import { describe, expect, it } from "vitest"

import type { Starter } from "@/api/types"
import { TechnologyDetails } from "./panes"
import { TechnologyForm } from "./TechnologyForm"
import { TechnologyPicker } from "./TechnologyPicker"
import { TechnologySearch } from "./TechnologySearch"
import { page, shop, technology } from "./testData"

const nothing = () => {}
const starter = (name: string, icon: string | null = null): Starter => ({
  key: name.toLowerCase(),
  name,
  category: "framework_library",
  icon,
  aliases: [],
  keywords: [],
  description: null,
  website: null,
})
const STARTERS = [
  starter("Angular", "devicon:angular"),
  starter("React", "devicon:react"),
  starter("REST"),
]

// The search as it opens, before anything is typed: `autoFocus` shows its choices at once.
const search = (assigns: boolean, data = shop(), chosen: string[] = []) =>
  page(
    <TechnologySearch
      workspace="acme"
      assigns={assigns}
      chosen={chosen}
      autoFocus
      onPick={nothing}
    />,
    { data, starters: STARTERS }
  )

describe("the search for a technology", () => {
  it("shows the workspace's own entries and the suggestions as two parts", () => {
    const html = search(true)
    const workspace = html.indexOf("In this workspace")
    const suggested = html.indexOf("Suggested technologies")
    expect(workspace).toBeGreaterThan(-1)
    expect(suggested).toBeGreaterThan(workspace)
    // The workspace's entries before the heading of the suggestions, the suggestions after it.
    expect(html.indexOf("Kotlin")).toBeLessThan(suggested)
    expect(html.indexOf(">Angular<")).toBeGreaterThan(suggested)
    expect(html).toContain("Add to your workspace and assign")
    // A suggestion is told apart by its part and by the word, not by colour alone.
    expect(html).toMatch(/Angular.*?Add/s)
    // Its logo comes from the application; one without a logo shows its initial.
    expect(html).toContain('src="/api/technology-icons/devicon/angular.svg"')
    expect(html).toMatch(/>R<\/span>/)
    // Nothing is created from nothing.
    expect(html).not.toContain("from scratch")
  })

  it("says what it does in the catalogue, where nothing is assigned", () => {
    const html = search(false)
    expect(html).toContain("Add to your workspace")
    expect(html).not.toContain("and assign")
  })

  it("leaves out what is chosen and says when nothing of the workspace is left", () => {
    const { technologies } = shop()
    const all = technologies.map((t) => t.id)
    expect(search(true, shop(), ["kotlin"])).not.toMatch(/>Kotlin</)
    expect(search(true, shop(), all)).toContain(
      "Every technology of the workspace is in the list."
    )
    expect(search(true, { owners: [], technologies: [] })).toContain(
      "No technologies in this workspace yet."
    )
  })

  it("shows a few of a long catalogue and offers the rest", () => {
    const many = Array.from({ length: 9 }, (_, i) => technology(`Tech ${i}`))
    const html = search(true, { owners: [], technologies: many })
    expect(html).toContain("Tech 5")
    expect(html).not.toContain("Tech 6")
    expect(html).toContain("Show more (3 more)")
  })

  it("is the search of an owner's list too", () => {
    const html = page(
      <TechnologyPicker
        workspace="acme"
        value={["kotlin"]}
        onChange={nothing}
        shown={3}
      />,
      { starters: STARTERS }
    )
    // The search opens from a button of the same words; its box is in the popover.
    expect(html).toMatch(
      /<button[^>]*aria-haspopup="dialog"[^>]*>.*?Search or create a technology…<\/button>/
    )
    expect(html).toContain(
      "New catalogue entries are kept if this edit is cancelled."
    )
  })
})

describe("the icon of a technology in its form", () => {
  const form = (icon: string | null) =>
    page(
      <TechnologyForm
        workspace="acme"
        technology={technology("Kotlin", { icon })}
        onCreated={nothing}
        onDeleted={nothing}
        onCancel={nothing}
      />
    )

  it("is named by its kind, with a way to change and to remove it", () => {
    const library = form("devicon:kotlin")
    expect(library).toContain("Library icon")
    expect(library).toContain('src="/api/technology-icons/devicon/kotlin.svg"')
    expect(library).toContain("Change icon")
    expect(library).toContain("Remove icon")
    const upload = form("upload:0b9f6a1e-5c1d-4f0e-9a51-2d1c6f1f7a10")
    expect(upload).toContain("Custom icon")
    expect(upload).toContain(
      'src="/api/workspaces/acme/technologies/icons/0b9f6a1e-5c1d-4f0e-9a51-2d1c6f1f7a10"'
    )
    // A generic icon of before is still shown, by name.
    expect(form("database")).toContain("Generic icon")
  })

  it("is nothing to remove when there is none", () => {
    const none = form(null)
    expect(none).toContain("No icon")
    expect(none).toContain("Choose icon")
    expect(none).not.toContain("Remove icon")
  })

  it("starts a new technology with the name that was asked for", () => {
    const html = page(<TechnologyDetails workspace="acme" />, {
      at: "?new=technology&name=Our%20Platform",
    })
    expect(html).toMatch(/<input[^>]*value="Our Platform"/)
    expect(html).toContain("No icon")
  })
})
