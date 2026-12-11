import { useContext } from "react"
import { QueryClientContext } from "@tanstack/react-query"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { namesOf, SHOWN_ON_CARD } from "./catalogue"
import { useTechnologies } from "./queries"
import { TechnologyIcon } from "./TechnologyIcon"

type Owner = {
  workspace: string
  technologies: string[]
  technology?: string | null
}

function Chips({
  owner,
  shown,
  icons,
}: {
  owner: Owner
  shown: number
  icons?: Map<string, string | null>
}) {
  const names = namesOf(owner)
  if (names.length === 0) return <>—</>
  const more = names.length - shown
  const chips = (
    <span className="flex flex-wrap items-center gap-1">
      {names.slice(0, shown).map((name, at) => (
        <span
          key={owner.technologies[at] ?? name}
          className="inline-flex max-w-40 items-center gap-1 rounded-md border bg-background py-0.5 pr-1.5 pl-0.5 text-xs"
        >
          <TechnologyIcon
            technology={{ name, icon: icons?.get(owner.technologies[at]) }}
            className="size-4 rounded-sm border-0 text-[9px]"
          />
          <span className="truncate">{name}</span>
        </span>
      ))}
      {more > 0 ? (
        <span
          className="rounded-md border bg-background px-1.5 py-0.5 text-xs"
          aria-label={`and ${more} more: ${names.slice(shown).join(", ")}`}
        >
          +{more}
        </span>
      ) : null}
    </span>
  )
  // The names that did not fit are told on hover, all of them in order.
  return more > 0 ? (
    <Tooltip>
      <TooltipTrigger render={chips} />
      <TooltipContent>{names.join(", ")}</TooltipContent>
    </Tooltip>
  ) : (
    chips
  )
}

function WithIcons({ owner, shown }: { owner: Owner; shown: number }) {
  const { data } = useTechnologies(owner.workspace)
  const icons = new Map(data?.map((t) => [t.id, t.icon]))
  return <Chips owner={owner} shown={shown} icons={icons} />
}

/**
 * An owner's technologies as a table cell shows them: the first few in order as chips,
 * "+N" for the rest, every name as the title. A dash while there is none. The names come
 * with the owner; the icons are the catalogue's, where there is one to ask.
 */
export function TechnologyNames({
  owner,
  shown = SHOWN_ON_CARD,
}: {
  owner: Owner
  shown?: number
}) {
  return useContext(QueryClientContext) ? (
    <WithIcons owner={owner} shown={shown} />
  ) : (
    <Chips owner={owner} shown={shown} />
  )
}
