import type { Technology } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { CHIP, labelIn, RADARS } from "./catalogue"

/** A radar recommendation as a small chip: its word, in its colour. */
export function StateChip({
  value,
  className,
}: {
  value: Technology["radar"]
  className?: string
}) {
  return (
    <Badge variant="outline" className={cn(CHIP[value], className)}>
      {labelIn(RADARS, value)}
    </Badge>
  )
}
