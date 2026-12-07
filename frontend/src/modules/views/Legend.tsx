import { cn } from "@/lib/utils"

/**
 * The legend's entries. Colour says what a card is: a person is green, software is blue
 * when it is the organisation's own and amber when it is someone else's. The border says where it
 * stands: dashed means outside the organisation. The two are independent, so a person can
 * be external too, and the legend shows that case as an entry of its own.
 */
export const LEGEND: { label: string; swatch: string }[] = [
  { label: "Person", swatch: "border-person bg-person/25" },
  {
    label: "External person",
    swatch: "border-dashed border-person bg-person/10",
  },
  { label: "Internal software", swatch: "border-internal bg-internal/25" },
  {
    label: "External software",
    swatch: "border-dashed border-external bg-external/10",
  },
]

/** What a card's colour and border mean, at the top of the canvas. */
export function Legend() {
  return (
    <ul
      aria-label="Legend"
      className="flex items-center gap-3 rounded-md border bg-card/90 px-2.5 py-1 text-xs text-card-foreground shadow-sm"
    >
      {LEGEND.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("h-2.5 w-3.5 rounded-[3px] border", item.swatch)}
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
