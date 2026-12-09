import type { Technology } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { CHIP, labelIn, LIFECYCLES, RADARS } from "./catalogue"

/** A lifecycle state or a radar recommendation as a small chip: its word, in its colour. */
export function StateChip({
  value,
  className,
}: {
  value: Technology["lifecycle"] | Technology["radar"]
  className?: string
}) {
  return (
    <Badge variant="outline" className={cn(CHIP[value], className)}>
      {labelIn(LIFECYCLES, value as Technology["lifecycle"]) ??
        labelIn(RADARS, value as Technology["radar"])}
    </Badge>
  )
}
