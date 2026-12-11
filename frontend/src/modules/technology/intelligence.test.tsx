// @vitest-environment jsdom
import { describe, expect, it } from "vitest"

import { renderToString } from "react-dom/server"

import { TechnologyMain } from "./panes"
import { radarConfig } from "./Radar"
import { TechnologyNames } from "./TechnologyNames"
import { htmlAfterClick, optionsOf, tooltipOf } from "@/test/dom"
import { inPage, page, shop } from "./testData"
import { radarEntries } from "./usage"

const main = (at: string, data?: ReturnType<typeof shop>) =>
  page(<TechnologyMain workspace="acme" />, { at, data })
const empty = { owners: [], technologies: [] }
/** The text of the page, without its markup. */
const text = (html: string) =>
  html.replaceAll(/<[^>]+>/g, " ").replaceAll(/\s+/g, " ")

describe("the overview", () => {
  const html = main("?page=overview")
  const words = text(html)

  it("counts the catalogue, and each figure leads to what it counts", () => {
    expect(words).toContain("Unique technologies 6")
    expect(words).toContain("Technologies in use 5")
    expect(words).toContain("Unclassified radar 1")
    expect(words).toContain("Deprecated in use 1")
    expect(html).toContain('href="/w/acme/technologies?usage=used"')
    expect(html).toContain('href="/w/acme/technologies?radar=unclassified"')
    expect(html).toContain(
      'href="/w/acme/technologies?lifecycle=deprecated&usage=used"'
    )
  })

  it("shows the most used first, the categories, and the totals of direct assignments", () => {
    expect(words.indexOf("Kotlin")).toBeLessThan(words.indexOf("Quarkus"))
    expect(html).toContain(
      "6 technologies by category: Language 2, Framework / library 1"
    )
    expect(html).toContain('href="/w/acme/technologies?category=language"')
    // What has no category is counted, and is no link: the catalogue has no filter for it.
    expect(words).toContain("No category 1")
    expect(words).toContain(
      "Direct assignments: 5 on elements · 4 on relationships"
    )
    expect(html).toContain('href="/w/acme/technologies?page=usage"')
  })

  it("names what may want a look as facts, with a way to each", () => {
    expect(words).toContain("JDBC — deprecated and in use")
    expect(words).toContain(
      "0 element assignments, 1 relationship assignment · Review usage"
    )
    expect(html).toContain(
      'href="/w/acme/technologies?technology=jdbc&tab=usage"'
    )
    expect(words).toContain("Redis — no radar recommendation")
    expect(words).toContain("1 unused technology")
    expect(words).toContain("it may be planned")
  })

  it("says so when nothing stands out, when nothing is assigned, and when there is nothing", () => {
    const { owners, technologies } = shop()
    const tidy = technologies
      .filter((t) => t.id === "kotlin")
      .map((t) => ({ ...t, lifecycle: "active" as const }))
    expect(
      text(main("?page=overview", { owners, technologies: tidy }))
    ).toContain("Nothing stands out.")
    const unassigned = technologies.map((t) => ({
      ...t,
      radar: "unclassified" as const,
      elements: 0,
      relationships: 0,
    }))
    const idle = text(
      main("?page=overview", { owners: [], technologies: unassigned })
    )
    expect(idle).toContain("No technology is assigned to anything yet.")
    expect(idle).toContain("6 unused technologies")
    expect(idle).toContain("6 technologies without a radar recommendation")
    expect(text(main("?page=overview", empty))).toContain(
      "This workspace has no technologies yet."
    )
  })
})

describe("a technology's own page", () => {
  const detail = (id: string, tab: string) =>
    main(`?technology=${id}&tab=${tab}`)

  it("has its name, what it is, and three tabs", () => {
    const html = detail("kotlin", "overview")
    const words = text(html)
    expect(html).toMatch(/<h1[^>]*>Kotlin<\/h1>/)
    expect(words).toContain("Technologies / Catalogue / Kotlin")
    expect(words).toContain("Language Active Adopt")
    expect(words).toContain("A language for the JVM.")
    expect(
      [...html.matchAll(/role="tab"[^>]*>([^<]+)</g)].map((m) => m[1])
    ).toEqual(["Overview", "Usage", "Related technologies"])
    expect(html).toMatch(/aria-selected="true"[^>]*>Overview</)
  })

  it("counts its direct owners and the systems they are in", () => {
    const words = text(detail("kotlin", "overview"))
    expect(words).toContain("Elements 2")
    expect(words).toContain("Relationships 1")
    expect(words).toContain("Systems 1")
    expect(words).toContain(
      "Shop Software system · 2 direct element assignments, 1 relationship assignment"
    )
    // A relationship between two systems counts in both.
    const grpc = text(detail("grpc", "overview"))
    expect(grpc).toContain("Systems 2")
    expect(grpc).toContain(
      "No element has it. The Usage tab lists the relationships that do."
    )
    const redis = text(detail("redis", "overview"))
    expect(redis).toContain("No software system has it.")
    expect(redis).toContain("It may be planned.")
  })

  it("lists its usage: elements and relationships apart, with position and a way to the owner", async () => {
    const html = detail("kotlin", "usage")
    const words = text(html)
    expect(words).toContain("Orders Shop Container 1 of 3")
    expect(html).toContain('href="/w/acme/model?element=orders"')
    expect(html).toContain("Open Orders in the model")
    // What another module knows of the element, once its fold is opened: here, its views.
    expect(
      text(
        await htmlAfterClick(
          inPage(<TechnologyMain workspace="acme" />, {
            at: "?technology=kotlin&tab=usage",
            modules: undefined,
          }),
          "button",
          "Show"
        )
      )
    ).toContain("views of orders")
    expect(words).toContain("API → Orders Hands over 2 of 2")
    expect(html).toContain('href="/w/acme/model?relationship=API → Orders"')
    const jdbc = text(detail("jdbc", "usage"))
    expect(jdbc).toContain("No direct element assignments.")
    expect(jdbc).toContain("Orders → Bank — 2 of 2")
    expect(text(detail("java", "usage"))).toContain(
      "No direct relationship assignments."
    )
  })

  it("lists what is assigned beside it, with on how many owners", () => {
    const html = detail("kotlin", "related")
    const words = text(html)
    expect(words).toContain("Quarkus 2")
    expect(words).toContain("gRPC 1")
    expect(words).toContain("Java 1")
    expect(words).toContain("not a dependency")
    expect(html).toContain(
      'href="/w/acme/technologies?technology=quarkus&tab=related"'
    )
    expect(text(detail("redis", "related"))).toContain(
      "Nothing that has Redis has another technology as well."
    )
  })
})

describe("the radar page", () => {
  it("has its title, its filters and how many are on it; the unclassified stand below", () => {
    const html = main("?page=radar")
    const words = text(html)
    expect(html).toMatch(/<h1[^>]*>Technology radar<\/h1>/)
    for (const filter of [
      "category",
      "system",
      "lifecycle",
      "usage",
      "radar recommendation",
    ]) {
      expect(html).toContain(`aria-label="Filter by ${filter}"`)
    }
    expect(words).toContain("5 on the radar · 1 unclassified")
    expect(html).toContain('aria-label="Technology radar"')
    expect(words).toContain("Unclassified (1)")
    expect(html).toMatch(/<button[^>]*>Redis<\/button>/)
  })

  it("filters by the systems the owners are in", async () => {
    expect(
      await optionsOf(
        inPage(<TechnologyMain workspace="acme" />, { at: "?page=radar" }),
        "Filter by system"
      )
    ).toContain("Bank")
  })

  it("says so without technologies, and when none has a recommendation", () => {
    expect(text(main("?page=radar", empty))).toContain("so the radar is empty")
    const { owners, technologies } = shop()
    const none = technologies.map((t) => ({
      ...t,
      radar: "unclassified" as const,
    }))
    const words = text(main("?page=radar", { owners, technologies: none }))
    expect(words).toContain("No technology has a recommendation yet.")
    expect(words).toContain("Unclassified (6)")
  })

  it("gives the Zalando radar our sectors, rings, theme colours and one entry per technology", () => {
    const config = radarConfig(
      "radar-1",
      0.8,
      radarEntries(shop().technologies)
    )
    expect([config.svg, config.scale]).toEqual(["radar-1", 0.8])
    // Its quadrants run from the bottom right clockwise; ours are named in the order of the screen.
    expect(config.quadrants.map((q) => q.name)).toEqual([
      "Integration & other",
      "Platforms & operations",
      "Languages & frameworks",
      "Data & storage",
    ])
    expect(config.rings.map((r) => r.name)).toEqual([
      "ADOPT",
      "TRIAL",
      "ASSESS",
      "HOLD",
    ])
    // The theme's colours by name, so that light and dark mode follow.
    expect(config.colors).toEqual({
      background: "var(--background)",
      grid: "var(--border)",
      inactive: "var(--muted)",
    })
    expect(config.links_in_new_tabs).toBe(false)
    const entry = (name: string) =>
      config.entries.find((e) => e.label === name)!
    // A language, adopted: top left, innermost. Its link names the technology.
    expect(entry("Kotlin")).toEqual({
      label: "Kotlin",
      quadrant: 2,
      ring: 0,
      moved: 0,
      active: true,
      link: "#kotlin",
    })
    expect([entry("gRPC").quadrant, entry("gRPC").ring]).toEqual([0, 1])
    // Without a category it is with integration; on hold it is outermost.
    expect([entry("JDBC").quadrant, entry("JDBC").ring]).toEqual([0, 3])
    // What has no recommendation is no entry.
    expect(config.entries.map((e) => e.label)).not.toContain("Redis")
  })
})

describe("the usage analysis", () => {
  const html = main("?page=usage")
  const words = text(html)

  it("has every element as a row and the assigned technologies as columns, with totals", () => {
    expect(html).toMatch(/<h1[^>]*>Technology usage analysis<\/h1>/)
    expect(html).toContain("Which element has which technology directly")
    for (const name of ["Shop", "API", "Orders", "Audit", "Customer"]) {
      expect(html).toContain(`>${name}</a>`)
    }
    expect(words).toContain("Technologies: 3 selected")
    expect(words).toContain("Visible assignments 2 2 1 5")
    expect(words).toContain("5 elements · 3 of 6 technologies shown")
  })

  it("groups the rows by system, and leads from a tick to its owner", () => {
    expect(words).toContain("Shop · 4 elements")
    expect(words).toContain("In no software system · 1 element")
    expect(html).toContain(
      'aria-label="Orders has Java, position 3 of 3. Open in the model"'
    )
    expect(html).toContain('href="/w/acme/model?element=orders"')
    expect(html).toContain(
      'href="/w/acme/technologies?technology=java&tab=usage"'
    )
  })

  it("shows the pairs most assigned together and the workspace's totals", () => {
    expect(words).toContain("Kotlin + Quarkus 2")
    expect(words).toContain("On elements 5")
    expect(words).toContain("On relationships 4")
  })

  it("says so without elements, and when no element has a technology", () => {
    expect(text(main("?page=usage", empty))).toContain(
      "This workspace has no elements yet."
    )
    const { owners, technologies } = shop()
    const bare = owners.map((o) => ({ ...o, technologies: [] }))
    const none = text(main("?page=usage", { owners: bare, technologies }))
    expect(none).toContain("None of these 5 elements has a technology.")
    expect(none).toContain("Nothing has two technologies yet.")
  })
})

describe("without a module that shows the owners", () => {
  // Technology knows no address of another module: without Model there is nowhere to lead.
  const alone = (at: string) =>
    page(<TechnologyMain workspace="acme" />, { at, modules: [] })

  it("names the owners all the same, as text and not as links", () => {
    const usage = alone("?technology=kotlin&tab=usage")
    expect(text(usage)).toContain("Orders Shop Container 1 of 3")
    expect(usage).not.toContain("in the model")
    const overview = alone("?technology=kotlin&tab=overview")
    expect(text(overview)).toContain("Shop Software system")
    expect(overview).not.toContain("/model")
    const matrix = alone("?page=usage")
    expect(text(matrix)).toContain("Visible assignments 2 2 1 5")
    expect(matrix).not.toContain("Open in the model")
  })
})

describe("the technologies of an owner, as chips", () => {
  const owner = {
    workspace: "acme",
    technologies: ["kotlin", "quarkus", "java", "grpc"],
    technology: "Kotlin, Quarkus, Java, gRPC",
  }

  it("are the first ones in order, and how many more there are", async () => {
    const html = page(<TechnologyNames owner={owner} shown={3} />)
    expect(text(html)).toMatch(/Kotlin .*Quarkus .*Java \+1/)
    expect(html).toContain('aria-label="and 1 more: gRPC"')
    expect(
      await tooltipOf(
        inPage(<TechnologyNames owner={owner} shown={3} />),
        "Kotlin"
      )
    ).toBe("Kotlin, Quarkus, Java, gRPC")
    expect(
      text(page(<TechnologyNames owner={owner} shown={4} />))
    ).not.toContain("+")
  })

  it("are a dash without technologies, and need no catalogue to show names", () => {
    const none = { workspace: "acme", technologies: [], technology: null }
    expect(page(<TechnologyNames owner={none} />)).toBe("—")
    // Outside the app's data, as in a test of a table: the names alone.
    expect(text(renderToString(<TechnologyNames owner={owner} />))).toContain(
      "Kotlin"
    )
  })
})

describe("a page as someone left it", () => {
  const left = (at: string, key: string, state: object) =>
    text(
      page(<TechnologyMain workspace="acme" />, {
        at,
        kept: { [`ruedi:acme:${key}`]: state },
      })
    )
  const usage = (filter: object, shape = "matrix") =>
    left("?page=usage", "technology-usage", {
      filter: {
        type: "element",
        system: "",
        kind: "",
        category: "",
        lifecycle: "",
        radar: "",
        query: "",
        columns: null,
        ...filter,
      },
      shape,
    })

  it("shows relationships as rows of their own, one between two systems under both", () => {
    const words = usage({ type: "relationship" })
    expect(words).toContain("Source → target")
    expect(words).toContain("API → Orders Hands over")
    expect(words).toContain("Bank · 1 relationship")
    expect(words).toContain("Shop · 2 relationships")
    expect(words).toContain(
      "1 relationship between two systems stands under both, so the groups add up to more than the total"
    )
    // No kind to filter by: a relationship has none.
    expect(words).not.toContain("Kind: All")
  })

  it("lists every assignment with its position, for elements and for relationships", () => {
    const elements = usage({}, "list")
    // Before a technology's name stands its tile: its icon, or its first letter.
    expect(elements).toMatch(/Orders Container Shop \S* ?Java 3 of 3/)
    const lines = usage({ type: "relationship" }, "list")
    expect(lines).toMatch(/Orders → Bank — Shop, Bank \S* ?JDBC 2 of 2/)
    expect(lines).toMatch(/API → Orders Hands over Shop \S* ?gRPC 1 of 2/)
  })

  it("narrows rows and columns by its filters, and offers to clear them", () => {
    const shop = usage({ system: "shop", kind: "container", query: "ord" })
    expect(shop).toContain("1 element · 3 of 6 technologies shown")
    expect(shop).toContain("Clear filters")
    // With a system chosen there is one group, so it has no heading.
    expect(shop).not.toContain("Shop · 1 element")
    expect(usage({ category: "language" })).toContain(
      "Technologies: 2 selected"
    )
    expect(usage({ columns: ["java", "redis"] })).toContain(
      "Visible assignments 1 0 1"
    )
    expect(usage({ query: "nothing like it" })).toContain(
      "No element matches the filters."
    )
    expect(usage({ category: "tool" })).toContain(
      "No technology matches the filters."
    )
    // The chosen column is not among the languages, so no column is left.
    expect(usage({ columns: ["redis"], category: "language" })).toContain(
      "among the chosen columns"
    )
    // A column nobody has: there are rows and a column, and no assignment to list.
    expect(usage({ columns: ["redis"] }, "list")).toContain(
      "No direct assignment in view."
    )
  })

  it("narrows the radar by category, system, lifecycle, usage and recommendation", () => {
    const radar = (filter: object) =>
      left("?page=radar", "technology-radar", {
        category: "",
        system: "",
        lifecycle: "",
        usage: "",
        radar: "",
        ...filter,
      })
    expect(radar({ category: "language" })).toContain(
      "2 on the radar · 0 unclassified"
    )
    expect(radar({ system: "bank" })).toContain("2 on the radar")
    expect(radar({ lifecycle: "deprecated" })).toContain("1 on the radar")
    expect(radar({ radar: "trial" })).toContain("2 on the radar")
    expect(radar({ usage: "unused" })).toContain(
      "0 on the radar · 1 unclassified"
    )
    const none = radar({ usage: "unused", radar: "adopt" })
    expect(none).toContain(
      "No technology with a recommendation matches the filters."
    )
    expect(none).toContain("Clear filters")
  })

  it("orders and narrows the catalogue", () => {
    const catalogue = (state: object) =>
      left("?page=catalogue", "technologies", {
        filter: {
          query: "",
          category: "",
          lifecycle: "",
          radar: "",
          usage: "",
        },
        sort: null,
        ...state,
      })
    const order = (words: string) =>
      ["gRPC", "Java", "JDBC", "Kotlin", "Quarkus", "Redis"]
        .map((name) => ({ name, at: words.indexOf(` ${name} `) }))
        .sort((a, b) => a.at - b.at)
        .map((entry) => entry.name)
    const by = (key: string, descending = false) =>
      order(catalogue({ sort: { key, descending } }).split("Uses")[1])
    expect(by("uses", true)[0]).toBe("Kotlin")
    expect(by("uses")[0]).toBe("Redis")
    expect(by("name", true)[0]).toBe("Redis")
    expect(by("category")[0]).toBe("Java")
    expect(by("lifecycle").at(-1)).toBe("JDBC")
    expect(by("radar")[0]).toBe("Redis")
    const found = catalogue({
      filter: {
        query: "kt",
        category: "",
        lifecycle: "",
        radar: "",
        usage: "",
      },
    })
    // By an alias.
    expect(found).toContain("1 of 6 technologies shown")
    expect(found).toContain("Clear filters")
  })
})
