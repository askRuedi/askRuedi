import { CheckIcon, RotateCcwIcon, SplineIcon } from "lucide-react"

import type { LineLayout, Routing } from "@/api/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { isAutomatic } from "./history"

/**
 * The ways one line can run on one view. "C4 default" is no routing of its own: the line
 * runs as every line does. The look of a line (stroke, arrowhead, the arcs at crossings) is
 * the same for all of them and is not a choice.
 */
export const ROUTINGS: { value: Routing | null; label: string; d: string }[] = [
  { value: null, label: "C4 default", d: "M2 12h6q3 0 3-3V7q0-3 3-3h8" },
  {
    value: "rounded",
    label: "Rounded orthogonal",
    d: "M2 12h6q3 0 3-3V7q0-3 3-3h8",
  },
  { value: "orthogonal", label: "Orthogonal", d: "M2 12h9V4h11" },
  { value: "straight", label: "Straight", d: "M2 13L22 3" },
  { value: "curved", label: "Curved", d: "M2 13C10 13 12 3 22 3" },
]

/** A small drawing of how a routing runs. */
function Glyph({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden
      className="h-4 w-6 shrink-0 fill-none stroke-current stroke-[1.5]"
    >
      <path d={d} />
    </svg>
  )
}

const RESET_HINT =
  "Back to the C4 default route and automatic connection points."

/**
 * The routing of the selected line, as a menu on the selection bar: the five ways it can
 * run, the one it has marked, and the way back to automatic. It is only there for a line
 * that stands for one relationship, and only while editing.
 */
export function RoutingMenu({
  layout,
  onRouting,
  onReset,
}: {
  layout: LineLayout
  onRouting: (routing: Routing | null) => void
  onReset: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        <SplineIcon data-icon="inline-start" />
        Routing
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Selected relationship · routing</DropdownMenuLabel>
          {ROUTINGS.map((option) => (
            <DropdownMenuItem
              key={option.label}
              onClick={() => onRouting(option.value)}
            >
              <Glyph d={option.d} />
              <span className="flex-1">{option.label}</span>
              {option.value === layout.routing ? (
                <CheckIcon aria-label="Current" />
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isAutomatic(layout)}
          title={RESET_HINT}
          onClick={onReset}
        >
          <RotateCcwIcon />
          Reset routing
        </DropdownMenuItem>
        <p className="px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
          C4 appearance fixed. Arc jumps are automatic.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The routing of the selected line in the details panel: the same five choices as a group
 * of options, what is set by hand on this view, and the reset with what it does.
 */
export function RoutingSection({
  layout,
  pending,
  onRouting,
  onReset,
}: {
  layout: LineLayout
  /** A change is on its way: the controls wait. */
  pending: boolean
  onRouting: (routing: Routing | null) => void
  onReset: () => void
}) {
  const ends = [
    layout.sourceSide ? "source" : null,
    layout.targetSide ? "target" : null,
  ].filter(Boolean)
  return (
    <section className="grid gap-2 border-t pt-3">
      <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Routing · this view only
      </h4>
      <div role="radiogroup" aria-label="Routing" className="grid gap-1">
        {ROUTINGS.map((option) => {
          const chosen = option.value === layout.routing
          return (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={chosen}
              disabled={pending}
              onClick={() => onRouting(option.value)}
              className={
                "flex items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 " +
                (chosen ? "border-primary bg-primary/5" : "border-transparent")
              }
            >
              <Glyph d={option.d} />
              <span className="flex-1">{option.label}</span>
              {chosen ? <CheckIcon aria-hidden className="size-4" /> : null}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {ends.length > 0
          ? `Connection point set by hand at the ${ends.join(" and the ")}. `
          : "Connection points are automatic; drag an end of the line to another point of its card to set one. "}
        Arc jumps at crossings, stroke and arrows are fixed.
      </p>
      <Button
        variant="outline"
        className="w-full justify-center"
        disabled={pending || isAutomatic(layout)}
        onClick={onReset}
      >
        <RotateCcwIcon data-icon="inline-start" />
        Reset routing
      </Button>
      <p className="text-xs text-muted-foreground">{RESET_HINT}</p>
    </section>
  )
}
