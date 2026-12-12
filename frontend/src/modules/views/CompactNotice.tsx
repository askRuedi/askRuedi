import { InfoIcon, XIcon } from "lucide-react"
import { useState } from "react"

import type { CatchUp, Model, ViewDetail } from "@/api/types"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Notice, noticeSummary } from "./Notice"

/**
 * What the model has changed under the view, said small in a corner of the canvas: how
 * many elements are missing and how many no longer fit. "Review" leads to where each can be
 * acted on (the picker for what is missing, the full notice for what no longer fits); the
 * cross puts the notice away until the model changes again. It never acts by itself.
 */
export function CompactNotice({
  view,
  model,
  pending,
  onReviewMissing,
  onCatchUp,
}: {
  view: ViewDetail
  model: Model
  /** A decision is on its way: the buttons wait. */
  pending: boolean
  /** Opens the picker, where the missing elements can be added. */
  onReviewMissing: () => void
  onCatchUp: (body: CatchUp) => void
}) {
  const key = JSON.stringify(view.pending)
  // What was put away: the same notice stays away, a new one shows.
  const [hidden, setHidden] = useState<string | null>(null)
  const { missing, misfit } = noticeSummary(view.pending)
  if ((!missing && !misfit) || hidden === key) return null

  return (
    <div
      role="status"
      aria-label="Notice"
      className="absolute top-3 right-3 z-10 flex items-start gap-2 rounded-lg border bg-card py-1.5 pr-1.5 pl-3 text-card-foreground shadow-md"
    >
      <div className="grid gap-1">
        {missing ? (
          <div className="flex items-center gap-2 text-xs">
            <InfoIcon aria-hidden className="size-3.5 text-muted-foreground" />
            <span className="mr-auto">{missing}</span>
            <Button variant="outline" size="xs" onClick={onReviewMissing}>
              Review
            </Button>
          </div>
        ) : null}
        {misfit ? (
          <div className="flex items-center gap-2 text-xs">
            <InfoIcon aria-hidden className="size-3.5 text-muted-foreground" />
            <span className="mr-auto">{misfit}</span>
            <Popover>
              <PopoverTrigger render={<Button variant="outline" size="xs" />}>
                Review
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[28rem] p-0">
                <Notice
                  view={{
                    ...view,
                    pending: { ...view.pending, add: [] },
                  }}
                  model={model}
                  pending={pending}
                  onCatchUp={onCatchUp}
                />
              </PopoverContent>
            </Popover>
          </div>
        ) : null}
      </div>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Dismiss the notice"
        title="Dismiss until the model changes again"
        onClick={() => setHidden(key)}
      >
        <XIcon />
      </Button>
    </div>
  )
}
