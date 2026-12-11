import type { Starter, Technology } from "@/api/types"
import { ICONS, nameKey } from "./catalogue"

/** How a reference to a logo of the library starts, and to an uploaded picture. */
export const DEVICON = "devicon:"
export const UPLOAD = "upload:"

/** What an upload may be, as the picker says it and checks it before sending. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024
export const UPLOAD_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]

/**
 * Where the picture of an icon reference is served: a logo of the library from the
 * application itself, an upload from its workspace. Nothing for a generic icon's name, for
 * no icon, and for anything else: an address is only ever made from these two forms.
 */
export function iconSrc(
  icon: string | null | undefined,
  workspace?: string
): string | undefined {
  if (!icon) return undefined
  if (icon.startsWith(DEVICON)) {
    const key = icon.slice(DEVICON.length)
    return /^[a-z0-9][a-z0-9-]*$/.test(key)
      ? `/api/technology-icons/devicon/${key}.svg`
      : undefined
  }
  if (icon.startsWith(UPLOAD) && workspace) {
    const id = icon.slice(UPLOAD.length)
    return /^[0-9a-f-]{36}$/.test(id)
      ? `/api/workspaces/${encodeURIComponent(workspace)}/technologies/icons/${id}`
      : undefined
  }
  return undefined
}

/**
 * An icon reference in words: a logo by its name in the library, an upload as what it is,
 * a generic icon by its name. Never the reference itself, which is for the API.
 */
export function iconName(icon: string | null | undefined): string {
  if (!icon) return "none"
  if (icon.startsWith(UPLOAD)) return "an uploaded picture"
  const name = icon.startsWith(DEVICON)
    ? icon.slice(DEVICON.length)
    : icon.replaceAll("_", " ")
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/** What kind of icon a reference is, in the words the form shows. */
export function iconKind(icon: string | null | undefined): string {
  if (!icon) return "No icon"
  if (icon.startsWith(DEVICON)) return "Library icon"
  if (icon.startsWith(UPLOAD)) return "Custom icon"
  return icon in ICONS ? "Generic icon" : "Unknown icon"
}

/** Why a chosen file cannot be an icon; nothing when it can. The server checks again, by the file's content. */
export function whyNotUploadable(file: {
  type: string
  size: number
}): string | undefined {
  if (!UPLOAD_TYPES.includes(file.type))
    return "Choose a PNG, JPEG, WebP or SVG picture."
  if (file.size > MAX_UPLOAD_BYTES) return "The file is larger than 2 MiB."
  if (file.size === 0) return "The file is empty."
  return undefined
}

/** A size in the words of a file list: "0.8 KB", "1.2 MB". */
export const fileSize = (bytes: number): string =>
  bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/**
 * The picture as the server takes it. A PNG or JPEG goes as it is. An SVG or a WebP is
 * drawn to a PNG here first: the browser draws it as an image, where an SVG runs no script
 * and loads nothing, so only its pixels ever leave this page.
 */
export async function uploadable(file: File): Promise<Blob> {
  if (file.type === "image/png" || file.type === "image/jpeg") return file
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = "async"
    image.src = url
    await image.decode()
    // An SVG without a size of its own is drawn at the size icons are kept at.
    const width = image.naturalWidth || 512
    const height = image.naturalHeight || 512
    const scale = Math.min(1, 512 / Math.max(width, height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("could not be drawn")),
        "image/png"
      )
    )
  } catch {
    throw new Error(
      "The picture could not be read. Choose another file, or save it as PNG first."
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Those of `items` a search text finds, best first: a name that is exactly the text, then
 * one that starts with it, then one that contains it, each by name; another word a thing is
 * found by (alias, keyword) counts like its name, after it. The server ranks the same way.
 * A blank text finds everything, in the order given.
 */
export function ranked<T>(
  items: T[],
  query: string,
  name: (item: T) => string,
  others: (item: T) => string[]
): T[] {
  const needle = nameKey(query)
  if (!needle) return items
  const rank = (text: string) => {
    const key = nameKey(text)
    return key === needle
      ? 0
      : key.startsWith(needle)
        ? 1
        : key.includes(needle)
          ? 2
          : 9
  }
  return items
    .map((item) => ({
      item,
      rank: Math.min(
        rank(name(item)) * 2,
        Math.min(9, ...others(item).map(rank)) * 2 + 1
      ),
    }))
    .filter((entry) => entry.rank < 18)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        nameKey(name(a.item)).localeCompare(nameKey(name(b.item)))
    )
    .map((entry) => entry.item)
}

/** How many entries a section of the search shows before "Show more", and before anything is typed. */
export const SECTION_SIZE = 6
export const POPULAR = 5

/**
 * What a search for technologies offers, in its three parts: the workspace's own entries
 * that are not chosen yet, the starters the workspace does not have, and whether the text
 * may become a technology of its own. A starter of that name does not stand in the way of
 * creating one; a technology of the workspace with that name or alias does.
 */
export function searchSections(
  catalogue: Technology[],
  starters: Starter[],
  query: string,
  chosen: string[]
) {
  const text = query.trim()
  const found = ranked(
    catalogue,
    text,
    (t) => t.name,
    (t) => t.aliases
  )
  const key = nameKey(text)
  const exact = text
    ? catalogue.filter((t) =>
        [t.name, ...t.aliases].some((name) => nameKey(name) === key)
      )
    : []
  const suggested = ranked(
    starters,
    text,
    (s) => s.name,
    (s) => [...(s.aliases ?? []), ...(s.keywords ?? [])]
  )
  return {
    text,
    /** Entries of the workspace to pick. */
    workspace: found.filter((t) => !chosen.includes(t.id)),
    /** Found, but in the owner's list already. */
    taken: found.filter((t) => chosen.includes(t.id)),
    /** Before anything is typed only a few well-known ones are offered. */
    suggestions: text ? suggested : suggested.slice(0, POPULAR),
    /** An alias that several technologies share: which one is meant is for the person to say. */
    ambiguous: exact.length > 1,
    creatable: text !== "" && exact.length === 0 && !text.includes(","),
  }
}
