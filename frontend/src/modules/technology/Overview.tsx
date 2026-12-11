import { Link } from "react-router-dom"
import {
  CheckIcon,
  InfoIcon,
  LayersIcon,
  RadarIcon,
  TriangleAlertIcon,
} from "lucide-react"

import type { PaneProps } from "@/shell/module"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { detailHref, labelIn, LIFECYCLES, technologiesHref } from "./catalogue"
import { Count, PageHeader, RowLink, useUsageData } from "./parts"
import { TechnologyIcon } from "./TechnologyIcon"
import { portfolio, usesOf } from "./usage"

/** One colour per category, in the catalogue's order; the legend beside the ring names each. */
const SLICES = [
  "#3b82c4",
  "#1f8a4c",
  "#6b7280",
  "#8257d6",
  "#d9a441",
  "#0e9aa7",
  "#b4554f",
  "#a3a3a3",
]

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`

/**
 * The overview of a workspace's technologies: how many there are, how many are used, and
 * what may want a look. Every figure is a link to the list it counts. These are facts
 * about assignments, not faults: an unused technology may be planned.
 */
export function Overview({ workspace }: PaneProps) {
  const { data, waiting } = useUsageData(workspace)
  if (!data) return waiting
  const p = portfolio(data.technologies)
  const href = (params: Record<string, string>) =>
    technologiesHref(workspace, params)
  const most = Math.max(1, ...p.mostUsed.map(usesOf))
  const deprecated = p.ending.filter((t) => t.lifecycle === "deprecated")

  // The ring: each category an arc as long as its share.
  const round = 2 * Math.PI * 40
  const lengths = p.categories.map(
    (c) => (c.count / Math.max(1, p.total)) * round
  )
  const arcs = p.categories.map((c, at) => ({
    ...c,
    length: lengths[at],
    offset: -lengths.slice(0, at).reduce((sum, length) => sum + length, 0),
    colour: SLICES[at % SLICES.length],
  }))

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Technology portfolio"
        hint="The technologies of this workspace, counted from what its elements and relationships have now."
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Count
            label="Unique technologies"
            value={p.total}
            icon={LayersIcon}
            to={href({ page: "catalogue" })}
          />
          <Count
            label="Technologies in use"
            value={p.inUse}
            icon={CheckIcon}
            tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            to={href({ usage: "used" })}
          />
          <Count
            label="Unclassified radar"
            value={p.unclassified.length}
            icon={RadarIcon}
            tone="bg-muted text-muted-foreground"
            to={href({ radar: "unclassified" })}
          />
          <Count
            label="Deprecated in use"
            value={deprecated.length}
            icon={TriangleAlertIcon}
            tone="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
            to={href({ lifecycle: "deprecated", usage: "used" })}
          />
        </dl>

        {p.total === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            This workspace has no technologies yet.{" "}
            <Link
              to={href({ new: "technology" })}
              className="text-link hover:underline"
            >
              Add one to the catalogue
            </Link>
            , or name one on an element or a relationship.
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <Card role="region" aria-label="Most used technologies">
                <CardHeader>
                  <CardTitle>
                    <h2>Most used technologies</h2>
                  </CardTitle>
                  <CardDescription>
                    Elements and relationships that have it directly, each once
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {p.mostUsed.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No technology is assigned to anything yet.
                    </p>
                  ) : (
                    <ul className="grid gap-1">
                      {p.mostUsed.map((t) => (
                        <li key={t.id}>
                          <Link
                            to={detailHref(workspace, t.id, "usage")}
                            className="flex items-center gap-3 rounded-sm py-1.5 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            <TechnologyIcon technology={t} />
                            <span className="w-32 shrink-0 truncate font-semibold">
                              {t.name}
                            </span>
                            <span
                              aria-hidden
                              className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted"
                            >
                              <span
                                className="block h-full rounded-full bg-sky-600"
                                style={{
                                  width: `${(usesOf(t) / most) * 100}%`,
                                }}
                              />
                            </span>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <span className="w-6 text-right tabular-nums" />
                                }
                              >
                                {usesOf(t)}
                              </TooltipTrigger>
                              <TooltipContent>{`${t.elements} elements, ${t.relationships} relationships`}</TooltipContent>
                            </Tooltip>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card role="region" aria-label="Technologies by category">
                <CardHeader>
                  <CardTitle>
                    <h2>Technologies by category</h2>
                  </CardTitle>
                  <CardDescription>All catalogue entries</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-6">
                    <svg
                      viewBox="0 0 100 100"
                      role="img"
                      aria-label={`${p.total} technologies by category: ${p.categories.map((c) => `${c.label} ${c.count}`).join(", ")}`}
                      className="size-40 shrink-0 -rotate-90"
                    >
                      {arcs.map((arc) => (
                        <circle
                          key={arc.label}
                          cx="50"
                          cy="50"
                          r="40"
                          fill="none"
                          stroke={arc.colour}
                          strokeWidth="17"
                          strokeDasharray={`${arc.length} ${round}`}
                          strokeDashoffset={arc.offset}
                        />
                      ))}
                      <g
                        className="rotate-90"
                        style={{ transformOrigin: "50px 50px" }}
                      >
                        <text
                          x="50"
                          y="50"
                          textAnchor="middle"
                          className="fill-foreground text-[16px] font-semibold"
                        >
                          {p.total}
                        </text>
                        <text
                          x="50"
                          y="61"
                          textAnchor="middle"
                          className="fill-muted-foreground text-[7px]"
                        >
                          technologies
                        </text>
                      </g>
                    </svg>
                    <ul className="min-w-48 flex-1 divide-y text-sm">
                      {arcs.map((arc) => {
                        const row = (
                          <>
                            <span
                              aria-hidden
                              className="size-2.5 rounded-full"
                              style={{ background: arc.colour }}
                            />
                            <span className="flex-1">{arc.label}</span>
                            <span className="font-semibold tabular-nums">
                              {arc.count}
                            </span>
                          </>
                        )
                        return (
                          <li key={arc.label}>
                            {arc.value ? (
                              <Link
                                to={href({ category: arc.value })}
                                className="flex items-center gap-2 py-1.5 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                {row}
                              </Link>
                            ) : (
                              <span className="flex items-center gap-2 py-1.5">
                                {row}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card
              role="region"
              aria-label="Requires attention"
              className="mt-4"
            >
              <CardHeader>
                <CardTitle>
                  <h2>Requires attention</h2>
                </CardTitle>
                <CardDescription>
                  Not errors: each is a fact about the catalogue that someone
                  may want to act on.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {p.ending.map((t) => (
                    <li key={t.id}>
                      <RowLink
                        to={detailHref(workspace, t.id, "usage")}
                        icon={TriangleAlertIcon}
                        title={`${t.name} — ${labelIn(LIFECYCLES, t.lifecycle)?.toLowerCase()} and in use`}
                        hint={`${plural(t.elements, "element assignment")}, ${plural(t.relationships, "relationship assignment")} · Review usage`}
                      />
                    </li>
                  ))}
                  {p.unclassified.length > 0 ? (
                    <li>
                      <RowLink
                        to={href({ radar: "unclassified" })}
                        icon={RadarIcon}
                        title={
                          p.unclassified.length === 1
                            ? `${p.unclassified[0].name} — no radar recommendation`
                            : `${p.unclassified.length} technologies without a radar recommendation`
                        }
                        hint={`${plural(p.unclassified.length, "technology", "technologies")} · Review classification`}
                      />
                    </li>
                  ) : null}
                  {p.unused.length > 0 ? (
                    <li>
                      <RowLink
                        to={href({ usage: "unused" })}
                        icon={InfoIcon}
                        title={plural(
                          p.unused.length,
                          "unused technology",
                          "unused technologies"
                        )}
                        hint={`Nothing has ${p.unused.length === 1 ? "it" : "them"} yet; ${p.unused.length === 1 ? "it" : "they"} may be planned · Browse catalogue`}
                      />
                    </li>
                  ) : null}
                  {p.ending.length + p.unclassified.length + p.unused.length ===
                  0 ? (
                    <li className="py-2 text-sm text-muted-foreground">
                      Nothing stands out.
                    </li>
                  ) : null}
                </ul>
              </CardContent>
            </Card>

            <Link
              to={href({ page: "usage" })}
              className="mt-4 block rounded-lg border bg-sky-50 px-4 py-3 text-sm outline-none hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-ring/50 dark:bg-sky-950/40 dark:hover:bg-sky-950"
            >
              <span className="font-semibold">Direct assignments:</span>{" "}
              {p.elementAssignments} on elements · {p.relationshipAssignments}{" "}
              on relationships
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
