import {
  type FitViewOptions,
  Panel,
  useReactFlow,
  useViewport,
} from "@xyflow/react"
import { MaximizeIcon, MinusIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/**
 * The zoom of the canvas, in its bottom left corner: out, the zoom in percent (a click puts
 * it back to 100%), in, and fit the whole view. It needs the React Flow around it.
 */
export function ZoomControls({ fit }: { fit: FitViewOptions }) {
  const flow = useReactFlow()
  const { zoom } = useViewport()
  const button = (
    label: string,
    onClick: () => void,
    icon: React.ReactNode
  ) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
  return (
    <Panel position="bottom-left">
      <div
        role="group"
        aria-label="Zoom"
        className="flex items-center gap-0.5 rounded-lg border bg-card p-0.5 text-card-foreground shadow-sm"
      >
        {button("Zoom out", () => void flow.zoomOut(), <MinusIcon />)}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="w-13 px-0 text-xs tabular-nums"
                aria-label={`Zoom ${Math.round(zoom * 100)}%. Back to 100%`}
                onClick={() => void flow.zoomTo(1)}
              />
            }
          >
            {Math.round(zoom * 100)}%
          </TooltipTrigger>
          <TooltipContent>Back to 100%</TooltipContent>
        </Tooltip>
        {button("Zoom in", () => void flow.zoomIn(), <PlusIcon />)}
        {button("Fit to view", () => void flow.fitView(fit), <MaximizeIcon />)}
      </div>
    </Panel>
  )
}
