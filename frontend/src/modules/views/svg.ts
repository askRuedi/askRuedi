import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import type { Model, ViewDetail } from "@/api/types"
import { c4TypeName, PALETTE } from "../model/c4Colour"
import { elementIcon, kindInfo, labelOf } from "../model/kinds"
import { namesOf, SHOWN_ON_CARD, shortList } from "../technology/catalogue"
import { CARD_RADIUS } from "./anchors"
import { framesOf } from "./frames"
import { buildGraph, linesToRoute } from "./graph"
import { KIND_LABEL } from "./kinds"
import { drawLines } from "./routes"

/** The fonts of an exported picture: ones every computer has, so text fits wherever it is opened. */
const SANS =
  "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"

/** What the export needs of the page it runs in; a test hands in its own. */
export type Page = {
  /** A CSS colour as the page shows it, written so that any SVG reader takes it: "#1168bd". */
  colour: (value: string, className?: string) => string
  /** How wide a text is in a CSS font, in pixels. */
  width: (text: string, font: string) => number
}

/** The page itself: colours and text widths as the browser has them. */
export function browserPage(): Page {
  const context = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  })!
  const probe = document.createElement("span")
  probe.style.display = "none"
  return {
    colour: (value, className = "") => {
      // A group's colour is a class that sets the variable the value names.
      probe.className = className
      probe.style.color = value
      document.body.append(probe)
      const shown = getComputedStyle(probe).color
      probe.remove()
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = shown
      context.fillRect(0, 0, 1, 1)
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data
      return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`
    },
    width: (text, font) => {
      context.font = font
      return context.measureText(text).width
    },
  }
}

const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
const n = (value: number) => Math.round(value * 100) / 100

/** The text cut to a width, with an ellipsis when it does not fit. */
function fit(page: Page, text: string, font: string, max: number): string {
  if (page.width(text, font) <= max) return text
  let cut = text
  while (cut.length > 1 && page.width(`${cut}…`, font) > max) {
    cut = cut.slice(0, -1)
  }
  return `${cut.trimEnd()}…`
}

/** The text broken into at most `lines` lines of a width; the last ends in an ellipsis when more would follow. */
function wrap(
  page: Page,
  text: string,
  font: string,
  max: number,
  lines: number
): string[] {
  const out: string[] = []
  let line = ""
  const words = text.split(/\s+/).filter(Boolean)
  for (let i = 0; i < words.length; i++) {
    const tried = line ? `${line} ${words[i]}` : words[i]
    if (page.width(tried, font) <= max || !line) {
      line = tried
      continue
    }
    if (out.length === lines - 1) {
      return [
        ...out,
        fit(page, `${line} ${words.slice(i).join(" ")}`, font, max),
      ]
    }
    out.push(line)
    line = words[i]
  }
  return [...out, fit(page, line, font, max)]
}

/**
 * A view as a picture of its own: an SVG of the diagram as View mode shows it, with its
 * cards, frames, lines, arcs at crossings and labels, under its name. Nothing of the editor
 * is in it: no selection, no connection points, no controls. It is drawn from the view and
 * the model with the same routing the canvas uses, so lines attach and run as they do
 * there.
 */
export function svgOf(
  view: ViewDetail,
  model: Model,
  page: Page = browserPage()
): string {
  const graph = buildGraph(view, model)
  const cards = graph.nodes.map((node) => ({
    id: node.id,
    x: node.position.x,
    y: node.position.y,
    width: node.data.width,
    height: node.data.height,
    data: node.data,
  }))
  const boxes = new Map(cards.map((c) => [c.id, c]))
  const frames = framesOf(cards, model)
  const lines = linesToRoute(graph.edges, boxes)
  const drawn = drawLines(lines, cards)

  const pad = 32
  const head = 56
  // Lines run round cards and labels hang off them: they take room too.
  const all = [...cards, ...frames, ...[...drawn.values()].map((d) => d.extent)]
  const left = Math.min(0, ...all.map((b) => b.x)) - pad
  const top = Math.min(0, ...all.map((b) => b.y)) - pad - head
  const right = Math.max(400, ...all.map((b) => b.x + b.width)) + pad
  const bottom = Math.max(0, ...all.map((b) => b.y + b.height)) + pad
  const width = right - left
  const height = bottom - top

  const ink = page.colour("var(--foreground)")
  const muted = page.colour("var(--muted-foreground)")
  const edge = page.colour("var(--edge)")
  const boundary = page.colour("var(--c4-boundary)")
  const paper = page.colour("var(--canvas)")
  const labelFill = page.colour("var(--card)")
  const labelLine = page.colour("var(--border)")

  const out: string[] = []
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="${n(left)} ${n(top)} ${n(width)} ${n(height)}" font-family="${SANS}">`,
    `<title>${escape(view.name)}</title>`,
    view.description ? `<desc>${escape(view.description)}</desc>` : "",
    `<defs><marker id="arrow" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1,1 L11,6 L1,11 Z" fill="${edge}" stroke="${edge}" stroke-linejoin="round"/></marker></defs>`,
    `<rect x="${n(left)}" y="${n(top)}" width="${n(width)}" height="${n(height)}" fill="${paper}"/>`
  )

  // The name of the view and what it is: C4 asks every diagram to say so.
  const scope = view.scope ? labelOf(model, view.scope) : view.workspace
  out.push(
    `<text x="${n(left + pad)}" y="${n(top + pad + 4)}" font-size="18" font-weight="600" fill="${ink}">${escape(view.name)}</text>`,
    `<text x="${n(left + pad)}" y="${n(top + pad + 24)}" font-size="12" fill="${muted}">${escape(`[${KIND_LABEL[view.kind]}: ${scope}]`)}</text>`
  )

  const byId = new Map(model.elements.map((e) => [e.id, e]))
  for (const frame of frames) {
    const element = byId.get(frame.elementId)
    if (!element) continue
    const type =
      c4TypeName(element.kind) ?? kindInfo(element.kind)?.singular ?? ""
    out.push(
      `<rect x="${n(frame.x)}" y="${n(frame.y)}" width="${n(frame.width)}" height="${n(frame.height)}" rx="8" fill="none" stroke="${boundary}" stroke-dasharray="4 3"/>`,
      `<text x="${n(frame.x + 12)}" y="${n(frame.y + 22)}" font-size="12" fill="${boundary}"><tspan font-weight="600">${escape(element.name)}</tspan> [${escape(type)}]</text>`
    )
  }

  for (const line of graph.edges) {
    const route = drawn.get(line.id)
    if (!route) continue
    out.push(
      `<path d="${route.path}" fill="none" stroke="${edge}" stroke-width="${line.data?.line.derived ? 1 : 1.5}" marker-end="url(#arrow)"/>`
    )
  }

  for (const card of cards) {
    const { element, paletteRow, tint } = card.data
    const fill = paletteRow
      ? page.colour(PALETTE[paletteRow].fill, tint)
      : labelFill
    const border = paletteRow
      ? page.colour(PALETTE[paletteRow].border, tint)
      : labelLine
    const text = paletteRow
      ? page.colour(
          paletteRow === "component"
            ? "var(--c4-component-text)"
            : paletteRow === "externalComponent"
              ? "#000"
              : PALETTE[paletteRow].external
                ? "#fff"
                : "var(--c4-text)",
          tint
        )
      : ink
    const x = card.x
    const y = card.y
    const inner = card.width - 12 - 24 - 8 - 12
    const Icon = elementIcon(element.kind, element.containerType)
    const technologies = shortList(namesOf(element), SHOWN_ON_CARD).text
    const external = paletteRow ? PALETTE[paletteRow].external : false
    const type = (
      (c4TypeName(element.kind) ?? kindInfo(element.kind)?.singular ?? "") +
      (external ? " · external" : "")
    ).toUpperCase()
    out.push(
      `<g fill="${text}">`,
      `<rect x="${n(x)}" y="${n(y)}" width="${card.width}" height="${card.height}" rx="${CARD_RADIUS}" fill="${fill}" stroke="${border}"/>`,
      Icon
        ? renderToStaticMarkup(
            createElement(Icon, { size: 14, x: x + 17, y: y + 15, color: text })
          )
        : "",
      `<text x="${n(x + 44)}" y="${n(y + 23)}" font-size="13" font-weight="600">${escape(fit(page, element.name, `600 13px ${SANS}`, inner))}</text>`,
      technologies
        ? `<text x="${n(x + 44)}" y="${n(y + 38)}" font-size="10.5" font-family="${MONO}" opacity="0.8">${escape(fit(page, technologies, `10.5px ${MONO}`, inner))}</text>`
        : ""
    )
    const description = element.description?.trim()
    if (description) {
      const from = y + 10 + (technologies ? 31 : 24) + 6 + 11
      wrap(page, description, `11px ${SANS}`, card.width - 24, 2).forEach(
        (row, i) =>
          out.push(
            `<text x="${n(x + 12)}" y="${n(from + i * 16)}" font-size="11" opacity="0.85">${escape(row)}</text>`
          )
      )
    }
    out.push(
      `<text x="${n(x + 12)}" y="${n(y + card.height - 13)}" font-size="9.5" font-weight="500" letter-spacing="0.5" opacity="0.9">${escape(type)}</text>`,
      `</g>`
    )
  }

  // Labels lie above everything, as on the canvas.
  for (const line of lines) {
    const route = drawn.get(line.id)
    if (!route || !line.label) continue
    const font = `500 10px ${SANS}`
    const rows = wrap(page, line.label, font, 158, 2)
    const wide = Math.max(...rows.map((row) => page.width(row, font))) + 12
    const high = rows.length * 13 + 5
    out.push(
      `<rect x="${n(route.labelX - wide / 2)}" y="${n(route.labelY - high / 2)}" width="${n(wide)}" height="${high}" rx="4" fill="${labelFill}" stroke="${labelLine}"/>`,
      ...rows.map(
        (row, i) =>
          `<text x="${n(route.labelX)}" y="${n(route.labelY - high / 2 + 12 + i * 13)}" font-size="10" font-weight="500" text-anchor="middle" fill="${edge}">${escape(row)}</text>`
      )
    )
  }
  out.push("</svg>")
  return out.filter(Boolean).join("\n")
}
