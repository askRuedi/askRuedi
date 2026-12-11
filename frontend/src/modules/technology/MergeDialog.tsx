import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { api } from "@/api/client"
import type {
  Technology,
  TechnologyMerge,
  TechnologyMergeRequest,
} from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  CATEGORIES,
  labelIn,
  LIFECYCLES,
  matching,
  RADARS,
  toggled,
} from "./catalogue"
import { iconName } from "./icons"
import { useTechnologies, useTechnologyMutations } from "./queries"
import { StateChip } from "./TechnologyChip"
import { TechnologyIcon } from "./TechnologyIcon"
import { usesOf } from "./usage"

const FIELD_LABEL: Record<string, string> = {
  category: "Category",
  lifecycle: "Lifecycle",
  radar: "Radar",
  description: "Description",
  website: "Website",
  icon: "Icon",
  radarRationale: "Radar rationale",
  reviewDate: "Review date",
  notes: "Notes",
}

/** A field's value as people read it. */
function shown(field: string, value: string | null | undefined): string {
  if (!value) return "none"
  if (field === "icon") return iconName(value)
  const label =
    field === "category"
      ? labelIn(CATEGORIES, value as never)
      : field === "lifecycle"
        ? labelIn(LIFECYCLES, value as never)
        : field === "radar"
          ? labelIn(RADARS, value as never)
          : undefined
  return label ?? (value.length > 40 ? `${value.slice(0, 40)}…` : value)
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`

/** The choices after one more: `value` for `field`, or the target's own again when it is empty. */
export function taken(
  take: Record<string, string>,
  field: string,
  value: string
): Record<string, string> {
  const next = { ...take }
  if (value === "") delete next[field]
  else next[field] = value
  return next
}

/**
 * What is sent to merge: the sources, the target's version as it was read, whether names
 * become aliases, and the chosen values, if any, as fields of the target.
 */
export function mergeOf(
  target: Technology,
  sources: string[],
  take: Record<string, string>,
  aliases: boolean
) {
  return {
    target: target.id,
    sources,
    version: target.version,
    aliases,
    fields: Object.keys(take).length > 0 ? take : undefined,
  } as TechnologyMergeRequest & { target: string }
}

/**
 * Merging technologies that mean the same into `target`, which stays. The sources are
 * chosen here, by hand: nothing is proposed for looking alike. Before anything changes the
 * server says what would: how many assignments move, how many would be doubles, and where
 * a source says something else than the target. The target keeps what it says unless a
 * choice here says otherwise.
 */
export function MergeDialog({
  workspace,
  target,
  onClose,
}: {
  workspace: string
  target: Technology
  onClose: () => void
}) {
  const all = useTechnologies(workspace).data ?? []
  const { merge } = useTechnologyMutations(workspace)
  const [sources, setSources] = useState<string[]>([])
  const [query, setQuery] = useState("")
  /** Per field in conflict, the value to give the target; absent keeps the target's. */
  const [take, setTake] = useState<Record<string, string>>({})
  const [aliases, setAliases] = useState(false)

  const request: TechnologyMergeRequest = { sources, version: target.version }
  const preview = useQuery({
    queryKey: ["merge-preview", workspace, target.id, target.version, sources],
    queryFn: () =>
      api
        .technologies(workspace)
        .merge(target.id, { ...request, dryRun: true }),
    enabled: sources.length > 0,
    retry: false,
  })
  const others = all.filter((t) => t.id !== target.id)
  const offered = query.trim() ? matching(others, query) : others
  const toggle = (id: string) => {
    setSources(toggled(sources, id))
    setTake({})
    merge.reset()
  }
  const confirm = () =>
    merge.mutate(mergeOf(target, sources, take, aliases), {
      onSuccess: onClose,
    })
  const p = preview.data

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Merge technologies</DialogTitle>
          <DialogDescription>
            Preview the changes before consolidating entries. A merge cannot be
            undone.
          </DialogDescription>
        </DialogHeader>

        <section aria-label="Retained technology">
          <h3 className="mb-2 text-sm font-semibold">Retained technology</h3>
          <div className="flex items-center gap-3 rounded-lg border bg-primary/5 p-3">
            <TechnologyIcon technology={target} className="size-9" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{target.name}</p>
              <p className="text-xs text-muted-foreground">
                {labelIn(CATEGORIES, target.category) ?? "No category"} ·{" "}
                {plural(usesOf(target), "existing assignment")}
              </p>
            </div>
            <StateChip value={target.lifecycle} />
            <StateChip value={target.radar} />
          </div>
        </section>

        <section aria-label="Sources to merge">
          <h3 className="mb-2 text-sm font-semibold">Sources to merge</h3>
          {others.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              The catalogue has no other technology to merge into this one.
            </p>
          ) : (
            <>
              <Input
                type="search"
                aria-label="Search technologies to merge"
                placeholder="Search by name or alias…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <ul className="mt-2 max-h-48 divide-y overflow-y-auto rounded-lg border">
                {offered.map((t) => (
                  <li key={t.id}>
                    <Label className="cursor-pointer gap-3 px-3 py-2 font-normal hover:bg-muted/50">
                      <Checkbox
                        checked={sources.includes(t.id)}
                        onCheckedChange={() => toggle(t.id)}
                      />
                      <TechnologyIcon technology={t} />
                      <span className="min-w-0 flex-1 truncate">{t.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {plural(usesOf(t), "direct use")}
                      </span>
                      <StateChip value={t.radar} />
                    </Label>
                  </li>
                ))}
                {offered.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-muted-foreground">
                    No technology matches.
                  </li>
                ) : null}
              </ul>
            </>
          )}
        </section>

        {sources.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Choose what is the same thing as {target.name}. Its assignments
            become assignments of {target.name}, and it leaves the catalogue.
          </p>
        ) : preview.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              The merge cannot be previewed: {preview.error.message}
            </AlertDescription>
          </Alert>
        ) : !p ? (
          <p className="text-sm text-muted-foreground">Counting…</p>
        ) : (
          <MergeImpact
            target={target}
            preview={p}
            take={take}
            onTake={setTake}
            aliases={aliases}
            onAliases={setAliases}
          />
        )}

        {merge.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              Nothing was merged: {merge.error.message}
            </AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!p || merge.isPending} onClick={confirm}>
            Merge technologies
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * What the server says a merge would change, and the choices it leaves: for each field in
 * which a source says something else than the target, whose value the target is to have,
 * and whether the sources' names become aliases. `take` holds the chosen value per field;
 * a field that is not in it keeps the target's.
 */
export function MergeImpact({
  target,
  preview: p,
  take,
  onTake,
  aliases,
  onAliases,
}: {
  target: Technology
  preview: TechnologyMerge
  take: Record<string, string>
  onTake: (take: Record<string, string>) => void
  aliases: boolean
  onAliases: (aliases: boolean) => void
}) {
  const conflicts = p.conflicts.filter((c) => c.field in FIELD_LABEL)
  return (
    <>
      <section
        aria-label="Impact preview"
        className="rounded-lg border bg-sky-50 p-3 text-sm dark:bg-sky-950/40"
      >
        <h3 className="font-semibold">Impact preview</h3>
        <p>
          {plural(p.sourceAssignments, "source assignment")} ·{" "}
          {plural(p.affectedOwners, "distinct owner")} ·{" "}
          {plural(p.duplicatesRemoved, "duplicate assignment")} removed
        </p>
        <p>
          {plural(p.targetAssignments, "assignment")} of {target.name} after the
          merge · {plural(p.sources.length, "source entry", "source entries")}{" "}
          removed
        </p>
      </section>

      <section aria-label="Metadata conflicts">
        <h3 className="mb-2 text-sm font-semibold">
          {conflicts.length === 0
            ? "No metadata conflict"
            : plural(conflicts.length, "Metadata conflict")}
        </h3>
        <div className="grid gap-2">
          {conflicts.map((c) => (
            <Select
              key={c.field}
              value={take[c.field] ?? ""}
              onValueChange={(value) =>
                onTake(taken(take, c.field, value ?? ""))
              }
            >
              <SelectTrigger
                aria-label={`${FIELD_LABEL[c.field]} of ${target.name} after the merge`}
                className="w-full"
              >
                <SelectValue>
                  {(value: string) =>
                    value === ""
                      ? `${FIELD_LABEL[c.field]}: keep target ${shown(c.field, c.target)}`
                      : `${FIELD_LABEL[c.field]}: use ${shown(c.field, value)} (from ${c.sources.find((s) => s.value === value)?.name})`
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">
                  {FIELD_LABEL[c.field]}: keep target {shown(c.field, c.target)}
                </SelectItem>
                {c.sources.map((s) => (
                  <SelectItem key={s.id} value={s.value}>
                    {FIELD_LABEL[c.field]}: use {shown(c.field, s.value)} (from{" "}
                    {s.name})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
        <Label className="mt-3 items-start leading-normal font-normal">
          <Checkbox
            checked={aliases}
            onCheckedChange={(checked) => onAliases(checked === true)}
            className="mt-0.5"
          />
          <span>
            Keep the source names as aliases of {target.name}
            <span className="block text-xs text-muted-foreground">
              A search for an old name then finds {target.name}, and a text that
              still says the old name is assigned to it.
            </span>
          </span>
        </Label>
        <p className="mt-2 text-xs text-muted-foreground">
          Each owner keeps {target.name} at the earliest position it or a source
          had; duplicate assignments are removed. Source names are not kept as
          aliases unless ticked above.
        </p>
      </section>
    </>
  )
}
