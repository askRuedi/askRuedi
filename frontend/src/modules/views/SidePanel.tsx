import { XIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

/**
 * The panel on the right of the canvas: details of what is selected, or a tool that needs
 * room. It is only there while it is asked for, and its cross closes it.
 */
export function SidePanel({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <aside
      aria-label={title}
      className="nokey flex w-80 shrink-0 flex-col border-l bg-background"
    >
      <div className="flex shrink-0 items-center gap-2 border-b py-2 pr-2 pl-4">
        <h2 className="mr-auto text-sm font-semibold">{title}</h2>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Close ${title.toLowerCase()}`}
          title="Close"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  )
}
