import { useState } from "react"

import { cn } from "@/lib/utils"
import { ICONS } from "./catalogue"
import { iconSrc } from "./icons"

/**
 * A technology's picture in a small tile, the same everywhere: its logo from the library or
 * its uploaded picture, fitted into the tile whole; a generic icon; or, without one or when
 * the picture cannot be loaded, the first letter of its name.
 */
export function TechnologyIcon({
  technology,
  className,
}: {
  technology: { name: string; icon?: string | null; workspace?: string }
  className?: string
}) {
  const src = iconSrc(technology.icon, technology.workspace)
  // The address that failed, so that another icon is tried afresh.
  const [failed, setFailed] = useState<string>()
  const Icon = technology.icon ? ICONS[technology.icon] : undefined
  const picture = src && failed !== src
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-xs font-semibold text-muted-foreground",
        // Logos are drawn for a light ground.
        picture && "bg-white",
        className
      )}
    >
      {picture ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(src)}
          className="size-full object-contain p-[12%]"
        />
      ) : Icon ? (
        <Icon className="size-[58%]" />
      ) : (
        technology.name.trim().charAt(0).toUpperCase()
      )}
    </span>
  )
}
