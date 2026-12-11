import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import type { Starter } from "@/api/types"
import {
  fileSize,
  iconKind,
  iconSrc,
  ranked,
  searchSections,
  whyNotUploadable,
} from "./icons"
import { TechnologyIcon } from "./TechnologyIcon"
import { technology } from "./testData"

const starter = (name: string, more: Partial<Starter> = {}): Starter => ({
  key: name.toLowerCase().replace(/\W/g, ""),
  name,
  category: "framework_library",
  icon: null,
  aliases: [],
  keywords: [],
  description: null,
  website: null,
  ...more,
})

const ID = "0b9f6a1e-5c1d-4f0e-9a51-2d1c6f1f7a10"

describe("where an icon's picture comes from", () => {
  it("is the application itself for a library logo, and the workspace for an upload", () => {
    expect(iconSrc("devicon:angular")).toBe(
      "/api/technology-icons/devicon/angular.svg"
    )
    expect(iconSrc(`upload:${ID}`, "acme corp")).toBe(
      `/api/workspaces/acme%20corp/technologies/icons/${ID}`
    )
  })

  it("is never an address a reference carries", () => {
    for (const icon of [
      "https://evil.example/x.svg",
      "//evil.example/x.svg",
      "javascript:alert(1)",
      "devicon:../../x",
      "devicon:a/b",
      "devicon:",
      "upload:../../secret",
      `upload:${ID}/../x`,
      "data:image/svg+xml,<svg/>",
      "database",
      "",
      null,
      undefined,
    ]) {
      expect(iconSrc(icon, "acme"), String(icon)).toBeUndefined()
    }
    // An upload is only found in its workspace.
    expect(iconSrc(`upload:${ID}`)).toBeUndefined()
  })

  it("is named in words by its kind", () => {
    expect(iconKind("devicon:react")).toBe("Library icon")
    expect(iconKind(`upload:${ID}`)).toBe("Custom icon")
    expect(iconKind("database")).toBe("Generic icon")
    expect(iconKind("")).toBe("No icon")
    expect(iconKind(null)).toBe("No icon")
  })
})

describe("the icon of a technology", () => {
  const html = (icon: string | null, workspace = "acme") =>
    renderToString(
      <TechnologyIcon technology={{ name: "kotlin", icon, workspace }} />
    )

  it("is its logo as a picture that fits its tile, never as markup", () => {
    const logo = html("devicon:kotlin")
    expect(logo).toContain('src="/api/technology-icons/devicon/kotlin.svg"')
    expect(logo).toContain("object-contain")
    expect(logo).toContain('alt=""')
    expect(html(`upload:${ID}`)).toContain(
      `src="/api/workspaces/acme/technologies/icons/${ID}"`
    )
  })

  it("is a generic icon by name, and the initial without one or with one that is not known", () => {
    expect(html("database")).toContain("lucide-database")
    expect(html(null)).toMatch(/>K<\/span>$/)
    expect(html("https://evil.example/x.svg")).toMatch(/>K<\/span>$/)
    expect(html("https://evil.example/x.svg")).not.toContain("<img")
    expect(html("<svg onload=alert(1)>")).not.toContain("<svg")
  })
})

describe("a file chosen as an icon", () => {
  it("is a PNG, JPEG, WebP or SVG of at most 2 MiB", () => {
    for (const type of [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/svg+xml",
    ])
      expect(whyNotUploadable({ type, size: 800 })).toBeUndefined()
    expect(whyNotUploadable({ type: "image/gif", size: 800 })).toMatch(/PNG/)
    expect(whyNotUploadable({ type: "text/html", size: 800 })).toMatch(/PNG/)
    expect(whyNotUploadable({ type: "", size: 800 })).toMatch(/PNG/)
    expect(
      whyNotUploadable({ type: "image/png", size: 2 * 1024 * 1024 + 1 })
    ).toMatch(/2 MiB/)
    expect(
      whyNotUploadable({ type: "image/png", size: 2 * 1024 * 1024 })
    ).toBeUndefined()
    expect(whyNotUploadable({ type: "image/png", size: 0 })).toMatch(/empty/)
    expect(fileSize(819)).toBe("0.8 KB")
    expect(fileSize(1_300_000)).toBe("1.2 MB")
  })
})

describe("a ranked search", () => {
  const names = (query: string, list: string[]) =>
    ranked(
      list,
      query,
      (name) => name,
      () => []
    )

  it("puts the exact name first, then what starts with the text, then what contains it", () => {
    expect(
      names("java", ["Eclipse Java EE", "JavaScript", "Java", "java ee"])
    ).toEqual(["Java", "java ee", "JavaScript", "Eclipse Java EE"])
    expect(names(" ANG ", ["Django", "AngularJS", "Angular"])).toEqual([
      "Angular",
      "AngularJS",
      "Django",
    ])
    expect(names("zzz", ["Angular"])).toEqual([])
    expect(names("  ", ["b", "a"])).toEqual(["b", "a"])
  })

  it("counts another word like the name, just after it", () => {
    const list = [
      { name: "Postgres tools", other: [] },
      { name: "PostgreSQL", other: ["Postgres"] },
      { name: "Postgres", other: [] },
    ]
    expect(
      ranked(
        list,
        "postgres",
        (t) => t.name,
        (t) => t.other
      ).map((t) => t.name)
    ).toEqual(["Postgres", "PostgreSQL", "Postgres tools"])
  })
})

describe("what a search for technologies offers", () => {
  const material = technology("Angular Material")
  const ts = technology("TypeScript", { aliases: ["TS"] })
  const starters = [
    starter("Java"),
    starter("Angular"),
    starter("AngularJS"),
    starter("PostgreSQL", { aliases: ["Postgres"] }),
    starter("Kubernetes", { aliases: ["K8s"] }),
    starter("Spring Boot", { keywords: ["Spring"] }),
    starter("React"),
  ]

  it("keeps the workspace's own, the suggestions and creating apart", () => {
    const found = searchSections([material, ts], starters, " ang ", [ts.id])
    expect(found.text).toBe("ang")
    expect(found.workspace.map((t) => t.name)).toEqual(["Angular Material"])
    expect(found.suggestions.map((s) => s.name)).toEqual([
      "Angular",
      "AngularJS",
    ])
    // The full text typed, not a guess at what was meant.
    expect(found.creatable).toBe(true)
    expect(found.ambiguous).toBe(false)
  })

  it("offers suggestions in an empty workspace, and a few before anything is typed", () => {
    const empty = searchSections([], starters, "ang", [])
    expect(empty.workspace).toEqual([])
    expect(empty.suggestions.map((s) => s.name)).toEqual([
      "Angular",
      "AngularJS",
    ])
    const blank = searchSections([], starters, "", [])
    expect(blank.suggestions.map((s) => s.name)).toEqual([
      "Java",
      "Angular",
      "AngularJS",
      "PostgreSQL",
      "Kubernetes",
    ])
    // A blank name is never created.
    expect(blank.creatable).toBe(false)
    expect(searchSections([], starters, "   ", []).creatable).toBe(false)
  })

  it("finds a suggestion by alias and keyword", () => {
    const of = (q: string) =>
      searchSections([], starters, q, []).suggestions.map((s) => s.name)
    expect(of("k8s")).toEqual(["Kubernetes"])
    expect(of("postgres")).toEqual(["PostgreSQL"])
    expect(of("spring")).toEqual(["Spring Boot"])
  })

  it("lets a name be created that only a suggestion has, but not one the workspace has", () => {
    // "Angular" is suggested and may still be made from scratch.
    expect(searchSections([material], starters, "Angular", []).creatable).toBe(
      true
    )
    // The workspace's own name or alias: creating would make a second one.
    expect(
      searchSections([material], starters, "angular material", []).creatable
    ).toBe(false)
    expect(searchSections([ts], starters, "ts", []).creatable).toBe(false)
    // A comma separates technologies, so it cannot be part of a name.
    expect(searchSections([], starters, "a, b", []).creatable).toBe(false)
  })

  it("does not offer again what is chosen, and says when an alias is shared", () => {
    const chosen = searchSections([material, ts], [], "type", [ts.id])
    expect(chosen.workspace).toEqual([])
    expect(chosen.taken.map((t) => t.name)).toEqual(["TypeScript"])
    const pg = technology("Postgres 16", { aliases: ["pg"] })
    const other = technology("Pgpool", { aliases: ["PG"] })
    const shared = searchSections([pg, other], [], "pg", [])
    expect(shared.ambiguous).toBe(true)
    expect(shared.creatable).toBe(false)
    expect(shared.workspace).toHaveLength(2)
  })
})
