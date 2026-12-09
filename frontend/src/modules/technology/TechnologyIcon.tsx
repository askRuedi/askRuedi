import { cn } from "@/lib/utils"
import { ICONS } from "./catalogue"

/** A technology's picture in a small tile: its icon, or the first letter of its name without one. */
export function TechnologyIcon({
  technology,
  className,
}: {
  technology: { name: string; icon?: string | null }
  className?: string
}) {
  const Icon = technology.icon ? ICONS[technology.icon] : undefined
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted text-xs font-semibold text-muted-foreground",
        className
      )}
    >
      {Icon ? (
        <Icon className="size-3.5" />
      ) : (
        technology.name.trim().charAt(0).toUpperCase()
      )}
    </span>
  )
}
