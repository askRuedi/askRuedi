import { cn } from "@/lib/utils"

const ITEMS = [
  { label: "Person", swatch: "bg-person" },
  { label: "Internal", swatch: "bg-internal" },
  { label: "External", swatch: "border border-dashed border-external" },
]

/** What the three tones mean, at the top of the canvas. */
export function Legend() {
  return (
    <ul
      aria-label="Legend"
      className="flex items-center gap-3 rounded-md border bg-card/90 px-2.5 py-1 text-xs text-card-foreground shadow-sm"
    >
      {ITEMS.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("size-2.5 rounded-full", item.swatch)}
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
