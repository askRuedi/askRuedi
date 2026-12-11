import type { ReactElement, ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BoxesIcon } from "lucide-react"
import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"

import type { Starter, Technology, TechnologyOwner } from "@/api/types"
import type { RuediModule } from "@/shell/module"
import { ModulesContext } from "@/shell/ModulesContext"

/** Builders and a small catalogue for the tests of this module. Not part of the app. */
export function technology(
  name: string,
  more: Partial<Technology> = {}
): Technology {
  return {
    id: name.toLowerCase(),
    workspace: "acme",
    name,
    description: null,
    category: null,
    lifecycle: "unknown",
    radar: "unclassified",
    icon: null,
    website: null,
    aliases: [],
    tags: [],
    notes: null,
    radarRationale: null,
    reviewDate: null,
    elements: 0,
    relationships: 0,
    createdAt: "",
    updatedAt: "",
    version: 1,
    ...more,
  }
}

export const SHOP = { id: "shop", name: "Shop" }
export const BANK = { id: "bank", name: "Bank" }

export const element = (
  name: string,
  technologies: string[],
  systems = [SHOP],
  kind = "container"
): TechnologyOwner => ({
  id: name.toLowerCase(),
  type: "element",
  kind,
  name,
  path: kind === "container" ? "Shop" : null,
  systems,
  technologies,
})

export const relationship = (
  name: string,
  technologies: string[],
  systems = [SHOP],
  description: string | null = null
): TechnologyOwner => ({
  id: name,
  type: "relationship",
  kind: "relationship",
  name,
  path: description,
  systems,
  technologies,
})

/** A shop: who has what, and a catalogue whose counts say the same. */
export function shop() {
  const owners = [
    element("Shop", [], [SHOP], "software_system"),
    element("API", ["kotlin", "quarkus"]),
    element("Orders", ["kotlin", "quarkus", "java"]),
    element("Audit", []),
    element("Customer", [], [], "person"),
    relationship("API → Orders", ["grpc", "kotlin"], [SHOP], "Hands over"),
    relationship("Orders → Bank", ["grpc", "jdbc"], [SHOP, BANK]),
  ]
  const count = (id: string, type: string) =>
    owners.filter((o) => o.type === type && o.technologies.includes(id)).length
  const technologies = [
    technology("gRPC", { category: "protocol_integration", radar: "trial" }),
    technology("Java", { category: "language", radar: "adopt" }),
    technology("JDBC", { lifecycle: "deprecated", radar: "hold" }),
    technology("Kotlin", {
      category: "language",
      lifecycle: "active",
      radar: "adopt",
      description: "A language for the JVM.",
      website: "https://kotlinlang.org",
      icon: "code",
      aliases: ["kt"],
    }),
    technology("Quarkus", { category: "framework_library", radar: "trial" }),
    technology("Redis", { category: "data_storage", lifecycle: "planned" }),
  ].map((t) => ({
    ...t,
    elements: count(t.id, "element"),
    relationships: count(t.id, "relationship"),
  }))
  return { owners, technologies }
}

/** As Model is for these pages: it says where its things are shown, and what it knows of a technology. */
const model: RuediModule = {
  id: "model",
  label: "Model",
  icon: BoxesIcon,
  List: () => null,
  Main: () => null,
  Details: () => null,
  hrefOf: (workspace, subject, id) =>
    subject === "element" || subject === "relationship"
      ? `/w/${workspace}/model?${subject}=${id}`
      : undefined,
  detailSections: [
    {
      subject: "element",
      title: "Views",
      Section: ({ subjectId }) => <span>views of {subjectId}</span>,
    },
  ],
}

/**
 * What a page of the module puts on the screen at an address, as text: the catalogue and
 * the owners are there as if the API had answered. Without `data`, nothing has arrived yet.
 * `kept` is what the browser tab remembers of a page (its filters, its form), by the page's
 * key: a page starts from it, which is how a test shows a page as someone left it.
 */
export function inPage(
  ui: ReactNode,
  {
    at = "",
    data = shop(),
    kept = {},
    modules = [model],
    starters,
  }: {
    at?: string
    data?: ReturnType<typeof shop> | null
    kept?: Record<string, object>
    /** The suggestions the workspace is offered, as if the API had answered. */
    starters?: Starter[]
    /** The other modules of the installation; none when Technology is on its own. */
    modules?: RuediModule[]
  } = {}
): ReactElement {
  const client = new QueryClient()
  // Set for this one rendering; the next call sets its own.
  // Defined, not assigned: a test that runs in jsdom has a session storage of its own.
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) =>
        key in kept ? JSON.stringify(kept[key]) : null,
      setItem: () => {},
    },
  })
  if (starters) {
    client.setQueryData(
      ["workspaces", "acme", "technologies", "starters"],
      starters
    )
  }
  if (data) {
    client.setQueryData(
      ["workspaces", "acme", "technologies"],
      data.technologies
    )
    client.setQueryData(
      ["workspaces", "acme", "technologies", "owners"],
      data.owners
    )
  }
  return (
    <QueryClientProvider client={client}>
      <ModulesContext value={modules}>
        <MemoryRouter initialEntries={[`/w/acme/technologies${at}`]}>
          {ui}
        </MemoryRouter>
      </ModulesContext>
    </QueryClientProvider>
  )
}

/** `inPage`, as the HTML it renders to. */
export function page(...args: Parameters<typeof inPage>): string {
  return (
    renderToString(inPage(...args))
      .replaceAll("<!-- -->", "")
      // The ampersand last: unescaped first, "&amp;#x27;" would turn into a quote it never was.
      .replaceAll("&#x27;", "'")
      .replaceAll("&amp;", "&")
  )
}
