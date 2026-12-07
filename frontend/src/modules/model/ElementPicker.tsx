import { useState } from "react"
import { ChevronsUpDownIcon } from "lucide-react"

import type { Element } from "@/api/types"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { KINDS } from "./kinds"

/**
 * Chooses one element from a list that can be searched: the candidates by C4 kind, each by
 * its full path ("Online Store / Web App"), so that two of the same name are told apart.
 * It takes the props a `Field` hands its control.
 */
export function ElementPicker({
  labels,
  candidates,
  value,
  onChange,
  className,
  placeholder = "Choose…",
  clearLabel,
  ...props
}: {
  /** Every element's full path, from `labelsOf`. */
  labels: Map<string, string>
  candidates: Element[]
  /** The chosen element's id; empty while none is. */
  value: string
  onChange: (id: string) => void
  className?: string
  /** What the button says while nothing is chosen. */
  placeholder?: string
  /** With it, the list starts with an entry of this name that chooses nothing: for a filter. */
  clearLabel?: string
  id?: string
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        {...props}
        // Named by the field's label and by what is chosen.
        aria-labelledby={
          `${props["aria-labelledby"] ?? ""} ${props.id ?? ""}`.trim() ||
          undefined
        }
        role="combobox"
        className={cn(
          "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-transparent px-2 py-1 text-left text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30",
          className
        )}
      >
        <span
          className={cn("min-w-0 truncate", !value && "text-muted-foreground")}
        >
          {value ? (labels.get(value) ?? "Deleted element") : placeholder}
        </span>
        <ChevronsUpDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 gap-0 p-0">
        <Command
          // Found by any part of the path or the kind, wherever in it the typed text is.
          filter={(_, search, keywords) =>
            keywords?.join(" ").toLowerCase().includes(search.toLowerCase())
              ? 1
              : 0
          }
        >
          <CommandInput placeholder="Search elements…" />
          <CommandList>
            <CommandEmpty>No element matches.</CommandEmpty>
            {clearLabel ? (
              <CommandGroup>
                <CommandItem
                  value=""
                  keywords={[clearLabel]}
                  data-checked={value === ""}
                  onSelect={() => {
                    onChange("")
                    setOpen(false)
                  }}
                >
                  {clearLabel}
                </CommandItem>
              </CommandGroup>
            ) : null}
            {KINDS.map((info) => {
              const ofKind = candidates.filter((e) => e.kind === info.kind)
              if (ofKind.length === 0) return null
              return (
                <CommandGroup key={info.kind} heading={info.plural}>
                  {ofKind.map((e) => (
                    <CommandItem
                      key={e.id}
                      value={e.id}
                      keywords={[labels.get(e.id) ?? e.name, info.singular]}
                      data-checked={e.id === value}
                      onSelect={() => {
                        onChange(e.id)
                        setOpen(false)
                      }}
                    >
                      {labels.get(e.id) ?? e.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
