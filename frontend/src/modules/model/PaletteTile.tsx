import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { PALETTE, type PaletteRow } from "./c4Colour"

/**
 * An element's icon on a small tile filled in the element's colours: how the tree, Model's
 * cards and the head of the element form show an element's palette row. Without a row the
 * tile stays empty and the icon takes the UI's neutral colour, so rows still line up.
 */
export function PaletteTile({
  row,
  icon: Icon,
  className,
}: {
  row: PaletteRow | null | undefined
  icon: LucideIcon | undefined
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded border",
        row
          ? PALETTE[row].className
          : "border-transparent text-muted-foreground",
        className
      )}
    >
      {Icon ? <Icon className="size-3.5" /> : null}
    </span>
  )
}
