import { useEffect, useId, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"

import { useKept } from "@/app/kept"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { PaneProps } from "@/shell/module"
import {
  radar_visualization,
  type RadarConfig,
} from "@/vendor/zalando-tech-radar/radar"
import {
  CATEGORIES,
  detailHref,
  labelIn,
  LIFECYCLES,
  RADARS,
  technologiesHref,
} from "./catalogue"
import { PageHeader, useUsageData } from "./parts"
import { TechnologyForm } from "./TechnologyForm"
import { radarEntries, RINGS, SECTORS, systemsIn, usesOf } from "./usage"

type Filter = {
  category: string
  system: string
  lifecycle: string
  usage: "" | "used" | "unused"
  radar: string
}
const NO_FILTER: Filter = {
  category: "",
  system: "",
  lifecycle: "",
  usage: "",
  radar: "",
}

/** The rings' colours, from Adopt outwards, as on Zalando's own radar. */
const RING_COLOUR = ["#5ba300", "#009eb0", "#c7ba00", "#e09b96"]

/**
 * Which of the radar's quadrants each sector of `SECTORS` is. The radar counts them from
 * the bottom right clockwise: languages are top left (2), data top right (3), platforms
 * bottom left (1), integration bottom right (0).
 */
const QUADRANT = [2, 3, 1, 0]

/** The size the radar is made for: at this width it is drawn one to one. */
const WIDTH = 1450

type Entry = ReturnType<typeof radarEntries>[number]

/**
 * What the Zalando radar is given, in its own options and nothing else: our sectors as its
 * quadrants, our rings in its colours, our theme's colours by name (so light and dark mode
 * follow without a new drawing), and one entry per technology whose link names it.
 */
export function radarConfig(
  svg: string,
  scale: number,
  entries: Entry[]
): RadarConfig {
  return {
    svg,
    scale,
    quadrants: [3, 2, 0, 1].map((sector) => ({ name: SECTORS[sector].label })),
    rings: RINGS.map((ring, at) => ({
      name: labelIn(RADARS, ring)!.toUpperCase(),
      color: RING_COLOUR[at],
    })),
    links_in_new_tabs: false,
    colors: {
      background: "var(--background)",
      grid: "var(--border)",
      inactive: "var(--muted)",
    },
    entries: entries.map((e) => ({
      label: e.technology.name,
      quadrant: QUADRANT[e.sector],
      ring: e.ring,
      moved: 0,
      active: true,
      // Read back when a blip or a legend line is picked.
      link: `#${e.technology.id}`,
    })),
  }
}

/**
 * The Zalando Tech Radar, as it is: it is given the entries and its own options, and
 * nothing of what it draws is changed afterwards. On a page narrower than the radar is
 * made for, its `scale` option makes it fit. Each entry's link names its technology, and
 * following one (a blip or a line of the legend, by pointer or keyboard) calls `onPick`.
 */
function ZalandoRadar({
  entries,
  onPick,
}: {
  entries: Entry[]
  onPick: (id: string) => void
}) {
  const id = `radar-${useId().replaceAll(":", "")}`
  const frame = useRef<HTMLDivElement>(null)
  const ref = useRef<SVGSVGElement>(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const fit = () =>
      setScale(Math.min(1, Math.round((element.clientWidth / WIDTH) * 50) / 50))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  // Everything the drawing depends on, as one text: the effect below runs when it changes.
  const drawn = JSON.stringify([
    scale,
    ...entries.map((e) => [
      e.technology.id,
      e.technology.name,
      e.ring,
      e.sector,
    ]),
  ])

  useEffect(() => {
    const svg = ref.current
    if (!svg || scale === 0) return
    svg.replaceChildren()
    radar_visualization(radarConfig(id, scale, entries))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `drawn` stands for the entries and the scale
  }, [id, drawn])

  return (
    <div ref={frame} className="overflow-x-auto">
      <svg
        ref={ref}
        id={id}
        role="group"
        aria-label="Technology radar"
        // The radar gives its legend and footer no colour, which makes them black: on our
        // svg they take the theme's text colour, so they can be read on a dark ground.
        className="mx-auto block rounded-lg fill-foreground"
        onClick={(event) => {
          const a = (event.target as Element).closest<SVGAElement>("a")
          if (!a) return
          event.preventDefault()
          const technology = a.href.baseVal.slice(1)
          if (technology) onPick(technology)
        }}
      />
    </div>
  )
}

/**
 * The technology radar: what is recommended, in four rings from Adopt at the centre to
 * Hold, and four sectors by category. It is the Zalando Tech Radar, given the technologies
 * that have a recommendation; those without stand in a list below, on no ring. The radar
 * has the whole width of the page: a picked technology opens in a sheet over it, where
 * its recommendation is changed, and not in a pane that would take room from the radar.
 */
export function Radar({ workspace }: PaneProps) {
  const { data, waiting } = useUsageData(workspace)
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const [filter, setFilter] = useKept<Filter>(
    `ruedi:${workspace}:technology-radar`,
    NO_FILTER
  )
  if (!data) return waiting

  const selectedId = search.get("technology")
  const selected = data.technologies.find((t) => t.id === selectedId)
  const select = (id: string) =>
    navigate(`?${new URLSearchParams({ page: "radar", technology: id })}`)
  const close = () => navigate("?page=radar")
  const set = (change: Partial<Filter>) => setFilter({ ...filter, ...change })
  const filtering = Object.values(filter).some((value) => value !== "")
  const inSystem = new Set(
    data.owners
      .filter((o) => o.systems.some((s) => s.id === filter.system))
      .flatMap((o) => o.technologies)
  )
  const kept = data.technologies.filter(
    (t) =>
      (filter.category === "" || t.category === filter.category) &&
      (filter.lifecycle === "" || t.lifecycle === filter.lifecycle) &&
      (filter.radar === "" || t.radar === filter.radar) &&
      (filter.usage === "" || usesOf(t) > 0 === (filter.usage === "used")) &&
      (filter.system === "" || inSystem.has(t.id))
  )
  const entries = radarEntries(kept)
  const unclassified = kept.filter((t) => t.radar === "unclassified")
  const choice = (
    label: string,
    name: string,
    key: keyof Filter,
    options: { value: string; label: string }[],
    width: string
  ) => {
    const items = [{ value: "", label: `${label}: All` }, ...options]
    return (
      <Select
        items={items}
        value={filter[key]}
        onValueChange={(value) =>
          set({ [key]: value ?? "" } as Partial<Filter>)
        }
      >
        <SelectTrigger aria-label={`Filter by ${name}`} className={width}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Technology radar"
        hint="Architecture recommendations, independent of lifecycle and of how much a technology is used."
      />
      <div className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto px-6 pb-6">
        <div className="flex flex-wrap items-center gap-2 py-3">
          {choice("Category", "category", "category", CATEGORIES, "w-44")}
          {choice(
            "System",
            "system",
            "system",
            systemsIn(data.owners).map((s) => ({ value: s.id, label: s.name })),
            "w-44"
          )}
          {choice("Lifecycle", "lifecycle", "lifecycle", LIFECYCLES, "w-36")}
          {choice(
            "In use",
            "usage",
            "usage",
            [
              { value: "used", label: "In use" },
              { value: "unused", label: "Unused" },
            ],
            "w-32"
          )}
          {choice("Radar", "radar recommendation", "radar", RADARS, "w-36")}
          {filtering ? (
            <Button variant="ghost" onClick={() => setFilter(NO_FILTER)}>
              Clear filters
            </Button>
          ) : null}
          <p className="ml-auto text-sm text-muted-foreground" role="status">
            {entries.length} on the radar · {unclassified.length} unclassified
          </p>
        </div>

        {data.technologies.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            This workspace has no technologies yet, so the radar is empty.{" "}
            <Link
              to={technologiesHref(workspace, { new: "technology" })}
              className="text-link hover:underline"
            >
              Add one to the catalogue
            </Link>
            .
          </div>
        ) : (
          <>
            {entries.length === 0 ? (
              <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                {filtering
                  ? "No technology with a recommendation matches the filters."
                  : "No technology has a recommendation yet. Pick one below, or in the catalogue, and set its radar recommendation."}
              </p>
            ) : (
              <ZalandoRadar entries={entries} onPick={select} />
            )}
            <Card
              size="sm"
              role="region"
              aria-label="Unclassified technologies"
              className="mt-4"
            >
              <CardHeader>
                <CardTitle>
                  <h2>Unclassified ({unclassified.length})</h2>
                </CardTitle>
                <CardDescription>
                  Without a recommendation, so on no ring. Pick one to give it
                  one.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-wrap gap-1.5">
                  {unclassified.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        aria-pressed={t.id === selectedId}
                        onClick={() => select(t.id)}
                        className="rounded-md border px-2 py-0.5 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:bg-primary/10"
                      >
                        {t.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <p className="mt-3 text-sm text-muted-foreground">
              Drawn by the{" "}
              <a
                href="https://github.com/zalando/tech-radar"
                target="_blank"
                rel="noreferrer noopener"
                className="text-link hover:underline"
              >
                Zalando Tech Radar
              </a>
              .
            </p>
          </>
        )}
      </div>
      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && close()}>
        <SheetContent side="right" className="gap-0 sm:max-w-md">
          <SheetHeader className="sr-only">
            <SheetTitle>Details</SheetTitle>
            <SheetDescription>
              The picked technology, to see and change
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {selected ? (
              <TechnologyForm
                key={selected.id}
                workspace={workspace}
                technology={selected}
                usage={detailHref(workspace, selected.id, "usage")}
                onCreated={(created) => select(created.id)}
                onDeleted={close}
                onCancel={close}
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
