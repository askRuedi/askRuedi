import { cn } from "@/lib/utils"
import { PALETTE, PALETTE_ROWS, type PaletteRow } from "../model/c4Colour"

/**
 * The key to the open view, at the top of the canvas: one entry for each kind of element
 * on it, in C4's order, each a swatch filled in that kind's colours. Kinds that are not on
 * the view are left out; with nothing on the view there is no legend.
 */
export function Legend({ rows }: { rows: (PaletteRow | null)[] }) {
  const present = new Set(rows)
  const entries = PALETTE_ROWS.filter((row) => present.has(row))
  if (entries.length === 0) return null
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border bg-card/90 px-2.5 py-1 text-xs text-card-foreground shadow-sm"
    >
      {entries.map((row) => (
        <li key={row} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              "h-2.5 w-3.5 rounded-[3px] border",
              PALETTE[row].className
            )}
          />
          {PALETTE[row].label}
        </li>
      ))}
    </ul>
  )
}
