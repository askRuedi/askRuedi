import { PlusIcon } from "lucide-react"
import { createElement, useState } from "react"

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
import { elementIcon, labelOf } from "../model/kinds"

/**
 * The toolbar's Add element: a searchable list of what may be put on the view and is not,
 * each by its full name. Choosing one closes the list and hands the element's id on.
 */
export function AddElement({
  elements,
  model,
  disabled,
  onAdd,
}: {
  /** What may be added, in the order to list it. */
  elements: Element[]
  model: Model
  disabled?: boolean
  onAdd: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        render={<Button variant="outline" size="sm" />}
      >
        <PlusIcon data-icon="inline-start" />
        Add element
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Filter elements…" />
          <CommandList>
            <CommandEmpty>Nothing more fits this view.</CommandEmpty>
            {elements.map((element) => {
              const label = labelOf(model, element.id)
              const Icon = elementIcon(element.kind, element.containerType)
              return (
                <CommandItem
                  key={element.id}
                  value={label}
                  onSelect={() => {
                    setOpen(false)
                    onAdd(element.id)
                  }}
                >
                  {Icon ? createElement(Icon) : null}
                  <span className="truncate">{label}</span>
                </CommandItem>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
