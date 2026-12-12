import {
  HandIcon,
  InfoIcon,
  LayoutGridIcon,
  MousePointer2Icon,
  PanelRightIcon,
  PlusIcon,
  Redo2Icon,
  SearchIcon,
  Undo2Icon,
} from "lucide-react"
import { createElement, type ReactNode, useState } from "react"

import type { Element, Model } from "@/api/types"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { elementIcon, kindInfo } from "../model/kinds"

/** What a drag on the empty canvas does while editing: select cards, or move the canvas. */
export type Tool = "select" | "pan"

/** Ctrl on most keyboards, the command key on a Mac. */
const MOD =
  typeof navigator !== "undefined" && /Mac|iP(hone|ad)/.test(navigator.platform)
    ? "⌘"
    : "Ctrl+"

/** A button of the toolbar that is only an icon: its name, and its shortcut, are its tooltip. */
function ToolButton({
  label,
  hint,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string
  /** What the tooltip says after the name: a shortcut, or why it is disabled. */
  hint?: string
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          // A disabled button still explains itself: it stays focusable and hoverable.
          <Button
            variant={pressed ? "secondary" : "outline"}
            size="icon-sm"
            aria-label={label}
            aria-pressed={pressed}
            aria-disabled={disabled}
            className={
              disabled ? "cursor-default opacity-40 hover:bg-transparent" : ""
            }
            onClick={() => !disabled && onClick()}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {hint ? <span className="ml-2 opacity-70">{hint}</span> : null}
      </TooltipContent>
    </Tooltip>
  )
}

/** Finds a card of the view by name and hands its element's id on. */
function FindElement({
  elements,
  onFind,
}: {
  elements: Element[]
  onFind: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <SearchIcon data-icon="inline-start" />
        Find element
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Find an element on this view…" />
          <CommandList>
            <CommandEmpty>No element of this view matches.</CommandEmpty>
            {elements.map((element) => {
              const Icon = elementIcon(element.kind, element.containerType)
              return (
                <CommandItem
                  key={element.id}
                  value={`${element.name} ${element.id}`}
                  onSelect={() => {
                    setOpen(false)
                    onFind(element.id)
                  }}
                >
                  {Icon ? createElement(Icon) : null}
                  <span className="truncate">{element.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {kindInfo(element.kind)?.singular}
                  </span>
                </CommandItem>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/**
 * The row above the canvas. While viewing it finds an element and says the view is
 * read-only; while editing it has undo and redo, Add element, Arrange and the two tools.
 * On the right, in both modes, the legend and the details panel are switched on and off.
 */
export function CanvasToolbar({
  editing,
  onView,
  onFind,
  history,
  adding,
  onAdd,
  arranging,
  onArrange,
  tool,
  onTool,
  legend,
  onLegend,
  details,
  onDetails,
}: {
  editing: boolean
  /** The elements on the view, for Find element. */
  onView: Element[]
  model: Model
  onFind: (id: string) => void
  history: {
    canUndo: string | null
    canRedo: string | null
    undo: () => void
    redo: () => void
  }
  /** The panel that adds elements is open. */
  adding: boolean
  onAdd: () => void
  /** The view is being arranged. */
  arranging: boolean
  onArrange: () => void
  tool: Tool
  onTool: (tool: Tool) => void
  legend: boolean
  onLegend: () => void
  details: boolean
  onDetails: () => void
}) {
  return (
    <div
      role="toolbar"
      aria-label={editing ? "Edit this view" : "Explore this view"}
      className="flex shrink-0 items-center gap-2 border-b bg-background px-3 py-1.5"
    >
      {editing ? (
        <>
          <ToolButton
            label={history.canUndo ? `Undo: ${history.canUndo}` : "Undo"}
            hint={history.canUndo ? `${MOD}Z` : "Nothing to undo"}
            disabled={!history.canUndo}
            onClick={history.undo}
          >
            <Undo2Icon />
          </ToolButton>
          <ToolButton
            label={history.canRedo ? `Redo: ${history.canRedo}` : "Redo"}
            hint={history.canRedo ? `${MOD}Shift+Z` : "Nothing to redo"}
            disabled={!history.canRedo}
            onClick={history.redo}
          >
            <Redo2Icon />
          </ToolButton>
          <Separator orientation="vertical" className="mx-1 h-5!" />
          <Button
            variant={adding ? "secondary" : "outline"}
            size="sm"
            aria-pressed={adding}
            onClick={onAdd}
          >
            <PlusIcon data-icon="inline-start" />
            Add element
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={arranging}
            onClick={onArrange}
          >
            <LayoutGridIcon data-icon="inline-start" />
            Arrange
          </Button>
          <Separator orientation="vertical" className="mx-1 h-5!" />
          <ToolButton
            label="Select"
            hint="Drag on the canvas to select several"
            pressed={tool === "select"}
            onClick={() => onTool("select")}
          >
            <MousePointer2Icon />
          </ToolButton>
          <ToolButton
            label="Pan"
            hint="Drag to move the canvas; or hold Space"
            pressed={tool === "pan"}
            onClick={() => onTool("pan")}
          >
            <HandIcon />
          </ToolButton>
        </>
      ) : (
        <>
          <span className="flex h-8 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 text-sm font-medium text-primary">
            <MousePointer2Icon className="size-4" />
            Explore
          </span>
          <FindElement elements={onView} onFind={onFind} />
        </>
      )}
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={legend}
          className={legend ? "" : "text-muted-foreground"}
          onClick={onLegend}
        >
          <InfoIcon data-icon="inline-start" />
          Legend
        </Button>
        <Button
          variant={details ? "secondary" : "outline"}
          size="sm"
          aria-pressed={details}
          onClick={onDetails}
        >
          <PanelRightIcon data-icon="inline-start" />
          Details
        </Button>
        {editing ? null : (
          <span className="text-xs text-muted-foreground">Read-only</span>
        )}
      </div>
    </div>
  )
}
