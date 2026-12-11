import { XIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

/**
 * What is selected, by name, with what can be done with it right there: a small bar near
 * the top of the canvas, below the legend and the notice, that comes with the selection and
 * goes with it. Its cross clears the
 * selection, as Escape and a click on the empty canvas do.
 */
export function SelectionBar({
  name,
  onClear,
  children,
}: {
  name: string
  onClear: () => void
  /** The actions of the selection. */
  children?: ReactNode
}) {
  return (
    <div
      role="toolbar"
      aria-label={`Selected: ${name}`}
      className="absolute top-14 left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1.5 rounded-lg border bg-card py-1 pr-1 pl-3 text-card-foreground shadow-md"
    >
      <span className="mr-1 max-w-56 truncate text-sm font-medium">{name}</span>
      {children}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Clear the selection"
        title="Clear the selection (Esc)"
        onClick={onClear}
      >
        <XIcon />
      </Button>
    </div>
  )
}
