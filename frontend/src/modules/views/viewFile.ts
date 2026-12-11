import type { Model, ViewDetail, ViewKind, ViewLayout } from "@/api/types"
import { ANCHORS } from "./anchors"
import { layoutOf } from "./history"
import { KIND_LABEL } from "./kinds"

/** What marks a file as an exported view, and the version of its shape. */
export const FORMAT = "askruedi-view"
export const FORMAT_VERSION = 1

/**
 * A view as its JSON export holds it: what it is, every card with its position, and every
 * line that has points or a routing of its own. Names are there for the reader; an import
 * goes by the ids.
 */
export type ViewFile = {
  format: typeof FORMAT
  version: number
  view: {
    id: string
    workspace: string
    kind: ViewKind
    scope: string | null
    name: string
    description: string | null
  }
  elements: { element: string; name: string; x: number; y: number }[]
  lines: (ViewLayout["lines"][number] & { source: string; target: string })[]
}

/** The JSON export of a view. */
export function viewFile(view: ViewDetail, model: Model): ViewFile {
  const name = (id: string) =>
    model.elements.find((e) => e.id === id)?.name ?? ""
  const ends = new Map(model.relationships.map((r) => [r.id, r]))
  const layout = layoutOf(view)
  return {
    format: FORMAT,
    version: FORMAT_VERSION,
    view: {
      id: view.id,
      workspace: view.workspace,
      kind: view.kind,
      scope: view.scope ?? null,
      name: view.name,
      description: view.description ?? null,
    },
    elements: layout.elements.map((e) => ({ ...e, name: name(e.element) })),
    lines: layout.lines.map((line) => ({
      ...line,
      source: name(ends.get(line.relationship)?.source ?? ""),
      target: name(ends.get(line.relationship)?.target ?? ""),
    })),
  }
}

/** A file name made of a view's name: "Online Shop: containers" is "online-shop-containers". */
export function fileNameOf(view: Pick<ViewDetail, "name">, extension: string) {
  const base = view.name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .toLowerCase()
  return `${base || "view"}.${extension}`
}

/** What an import would do to the open view, said before it is confirmed. */
export type ImportPlan = {
  layout: ViewLayout
  /** The name of the view the file was exported from. */
  from: string
  /** Cards the file has and the view has not, and the other way round. */
  added: number
  removed: number
  /** Cards both have. */
  kept: number
  /** Lines with points or a routing of their own. */
  lines: number
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const SIDES = new Set(ANCHORS.map((a) => a.side))
const ROUTINGS = new Set(["rounded", "orthogonal", "straight", "curved"])

/**
 * Reads the text of a file as an exported view and says what importing it into `view`
 * would do. Throws an `Error` whose message says, for the person, why the file cannot be
 * imported: it is not JSON, not an exported view, of another kind of view, or malformed.
 * Whether its elements fit the view is the server's to say, when the import is sent.
 */
export function planImport(text: string, view: ViewDetail): ImportPlan {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error("This file is not JSON.")
  }
  if (!isObject(file) || file.format !== FORMAT) {
    throw new Error("This JSON file is not a view exported from askRuedi.")
  }
  if (file.version !== FORMAT_VERSION) {
    throw new Error(
      `This file has version ${String(file.version)} of the export format; this askRuedi reads version ${FORMAT_VERSION}.`
    )
  }
  const meta = isObject(file.view) ? file.view : {}
  const kind = meta.kind as ViewKind
  if (kind !== view.kind) {
    throw new Error(
      `This file holds a ${(KIND_LABEL[kind] ?? String(kind)).toLowerCase()}; this view is a ${KIND_LABEL[view.kind].toLowerCase()}.`
    )
  }
  if (!Array.isArray(file.elements)) {
    throw new Error("This file has no list of elements.")
  }
  const elements = file.elements.map((entry: unknown, i: number) => {
    if (
      !isObject(entry) ||
      typeof entry.element !== "string" ||
      typeof entry.x !== "number" ||
      typeof entry.y !== "number"
    ) {
      throw new Error(`Element ${i + 1} of this file has no id or no position.`)
    }
    return {
      element: entry.element,
      x: Math.round(entry.x),
      y: Math.round(entry.y),
    }
  })
  const lines = (Array.isArray(file.lines) ? file.lines : []).map(
    (entry: unknown, i: number) => {
      const side = (value: unknown) =>
        value == null
          ? null
          : (value as ViewLayout["lines"][number]["sourceSide"])
      const at = (value: unknown) => (typeof value === "number" ? value : null)
      if (
        !isObject(entry) ||
        typeof entry.relationship !== "string" ||
        [entry.sourceSide, entry.targetSide].some(
          (s) => s != null && !SIDES.has(s as never)
        ) ||
        (entry.routing != null && !ROUTINGS.has(entry.routing as string))
      ) {
        throw new Error(
          `Line ${i + 1} of this file is not one this askRuedi knows.`
        )
      }
      return {
        relationship: entry.relationship,
        sourceSide: side(entry.sourceSide),
        sourceAt: at(entry.sourceAt),
        targetSide: side(entry.targetSide),
        targetAt: at(entry.targetAt),
        routing: (entry.routing ??
          null) as ViewLayout["lines"][number]["routing"],
      }
    }
  )
  const now = new Set(view.elements.map((e) => e.element))
  const then = new Set(elements.map((e) => e.element))
  const kept = [...then].filter((id) => now.has(id)).length
  return {
    layout: { elements, lines },
    from: typeof meta.name === "string" ? meta.name : "",
    added: then.size - kept,
    removed: now.size - kept,
    kept,
    lines: lines.length,
  }
}

/** Hands a file to the browser to save. */
export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // The browser has taken the address by the time the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Draws an SVG as a PNG, twice as large as its own size, so that it stays sharp. */
export async function pngOf(svg: string, scale = 2): Promise<Blob> {
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil(image.width * scale)
  canvas.height = Math.ceil(image.height * scale)
  const context = canvas.getContext("2d")
  if (!context) throw new Error("The browser gave no canvas to draw on.")
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("The picture could not be made.")),
      "image/png"
    )
  )
}
