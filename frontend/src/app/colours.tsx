import { BanIcon } from "lucide-react"

import type { BaseColour } from "@/api/types"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Field } from "./form"

/**
 * The base colours a workspace or a group can have, in the order the picker shows them: the
 * colour wheel from the brand's C4 blue, the default, then white and black.
 */
export const BASE_COLOURS: { value: BaseColour; label: string }[] = [
  { value: "blue", label: "Blue" },
  { value: "violet", label: "Violet" },
  { value: "magenta", label: "Magenta" },
  { value: "red", label: "Red" },
  { value: "amber", label: "Amber" },
  { value: "yellow", label: "Yellow" },
  { value: "green", label: "Green" },
  { value: "teal", label: "Teal" },
  { value: "white", label: "White" },
  { value: "black", label: "Black" },
]

/**
 * The class names that draw whatever carries them, and what is inside it, in a base colour:
 * the palette's tokens are computed again from that colour. They are in `index.css`.
 * Written out in full, so that Tailwind finds every class.
 */
const TINTS: Record<BaseColour, string> = {
  blue: "c4-tint c4-tint-blue",
  violet: "c4-tint c4-tint-violet",
  magenta: "c4-tint c4-tint-magenta",
  red: "c4-tint c4-tint-red",
  amber: "c4-tint c4-tint-amber",
  yellow: "c4-tint c4-tint-yellow",
  green: "c4-tint c4-tint-green",
  teal: "c4-tint c4-tint-teal",
  white: "c4-tint c4-tint-white",
  black: "c4-tint c4-tint-black",
}

/** The class names for a colour; none without one. */
export function tintClass(
  colour: BaseColour | null | undefined
): string | undefined {
  return colour ? TINTS[colour] : undefined
}

/**
 * A choice among the base colours, as round swatches. With `none` there is one more choice
 * before them, named by it, that stands for no colour of one's own. Spread a `Field`'s
 * props onto it.
 */
export function ColourPicker({
  id,
  value,
  onChange,
  none,
  ...props
}: {
  id: string
  value: BaseColour | null
  onChange: (colour: BaseColour | null) => void
  none?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}) {
  const choices: { value: BaseColour | null; label: string }[] = [
    ...(none ? [{ value: null, label: none }] : []),
    ...BASE_COLOURS,
  ]
  return (
    <div role="radiogroup" {...props} className="flex flex-wrap gap-2">
      {choices.map((choice, at) => (
        <Tooltip key={choice.label}>
          <TooltipTrigger render={<label />}>
            <input
              type="radio"
              name={id}
              id={at === 0 ? id : undefined}
              className="peer sr-only"
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
            />
            <span
              className={cn(
                "flex size-7 cursor-pointer items-center justify-center rounded-full border ring-offset-2 ring-offset-background peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                choice.value
                  ? "border-(--c4-system-border) bg-(--c4-system)"
                  : "text-muted-foreground",
                tintClass(choice.value)
              )}
            >
              {choice.value ? null : <BanIcon className="size-4" />}
            </span>
            <span className="sr-only">{choice.label}</span>
          </TooltipTrigger>
          <TooltipContent>{choice.label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

/** The picker as a form field: its label, the API's complaint about it and a hint. */
export function ColourField({
  value,
  onChange,
  none,
  error,
  hint,
}: {
  value: BaseColour | null
  onChange: (colour: BaseColour | null) => void
  none?: string
  error?: string
  hint: string
}) {
  return (
    <Field label="Colour" error={error} hint={hint}>
      {(props) => (
        <ColourPicker
          {...props}
          none={none}
          value={value}
          onChange={onChange}
        />
      )}
    </Field>
  )
}

/**
 * Makes a colour the base of every element drawn in the document, drawers and dialogs
 * included, which render outside the shell. Returns what takes it away again.
 */
export function tintDocument(
  colour: BaseColour | null | undefined,
  root: Pick<Element, "classList"> = document.documentElement
): (() => void) | undefined {
  const names = tintClass(colour)?.split(" ")
  if (!names) return undefined
  root.classList.add(...names)
  return () => root.classList.remove(...names)
}
