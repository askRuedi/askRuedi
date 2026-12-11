import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { expect, type APIRequestContext } from "@playwright/test"

/**
 * The design's example (docs/design/technology-management-v1/example-data.json), built in a
 * workspace through the API. It exists so that what the app counts can be held against
 * the figures of the design. It is test data: nothing of it is in the product.
 */
type Example = {
  mergeVariant: { additionalTechnologies: Record<string, string[]> }
  technologies: Record<
    string,
    { cat: string; life: string; rad: string; desc: string; url: string }
  >
  elements: Record<string, string[]>
  relationships: Record<string, string[]>
}
const example: Example = JSON.parse(
  readFileSync(
    resolve(
      import.meta.dirname,
      "../../docs/design/technology-management-v1/example-data.json"
    ),
    "utf8"
  )
)

const CATEGORY: Record<string, string> = {
  Language: "language",
  "Framework/library": "framework_library",
  "Data/storage": "data_storage",
  "Protocol/integration": "protocol_integration",
  "Platform/runtime": "platform_runtime",
}
/** What the example has outside the Online Shop: a person and three systems of others. */
const OUTSIDE = [
  "Customer",
  "Email Service",
  "Payment Provider",
  "Warehouse System",
]

/**
 * Builds the example and answers the ids by name. With `merge`, also the two technologies
 * of the design's merge screen (Postgres, PostgreSQL 16) and their three assignments.
 */
export async function seedExample(
  request: APIRequestContext,
  workspace: string,
  { merge = false } = {}
) {
  const api = `/api/workspaces/${workspace}`
  const post = async (path: string, data: Record<string, unknown>) => {
    const response = await request.post(`${api}${path}`, { data })
    expect(response.status(), `POST ${path}`).toBe(201)
    return (await response.json()).id as string
  }
  expect(
    (
      await request.post("/api/workspaces", {
        data: { name: "Acme Corp", key: workspace },
      })
    ).status()
  ).toBe(201)

  const technologies: Record<string, string> = {}
  for (const [name, t] of Object.entries(example.technologies)) {
    technologies[name] = await post("/technologies", {
      name,
      description: t.desc || null,
      category: CATEGORY[t.cat],
      lifecycle: t.life.toLowerCase(),
      radar: t.rad.toLowerCase(),
      website: t.url || null,
    })
  }
  const extra = merge ? example.mergeVariant.additionalTechnologies : {}
  if (merge) {
    technologies.Postgres = await post("/technologies", {
      name: "Postgres",
      category: "data_storage",
      radar: "adopt",
    })
    technologies["PostgreSQL 16"] = await post("/technologies", {
      name: "PostgreSQL 16",
      category: "data_storage",
      radar: "trial",
    })
  }

  const elements: Record<string, string> = {}
  elements["Online Shop"] = await post("/model/software-systems", {
    name: "Online Shop",
  })
  elements.Customer = await post("/model/people", { name: "Customer" })
  for (const name of OUTSIDE.slice(1)) {
    elements[name] = await post("/model/software-systems", {
      name,
      external: true,
    })
  }
  for (const [name, names] of Object.entries(example.elements)) {
    const more = Object.entries(extra)
      .filter(([, owners]) => owners.includes(name))
      .map(([technology]) => technology)
    elements[name] = await post("/model/containers", {
      name,
      parent: elements["Online Shop"],
      technologies: [...names, ...more].map((n) => technologies[n]),
    })
  }
  for (const [ends, names] of Object.entries(example.relationships)) {
    const [source, target] = ends.split(" → ")
    await post("/model/relationships", {
      source: elements[source],
      target: elements[target],
      description: `${source} to ${target}`,
      technologies: names.map((n) => technologies[n]),
    })
  }
  return { api, technologies, elements }
}
