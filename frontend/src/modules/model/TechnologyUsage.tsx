import { Link } from "react-router-dom"

import type { Model } from "@/api/types"
import {
  modulePath,
  type DetailSection,
  type DetailSectionProps,
} from "@/shell/module"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { TECHNOLOGY_SUBJECT } from "../technology/catalogue"
import { Figure } from "../technology/TechnologyForm"
import { labelsOf } from "./choices"
import { kindInfo } from "./kinds"
import { useModelData } from "./queries"
import { inventoryHref, scopeHref } from "./useModel"

const link =
  "rounded-sm font-medium hover:underline focus-visible:underline focus-visible:outline-none"

/** What of the model has a technology directly: elements and relationships that name it. */
export function ownersOf(model: Model, technology: string) {
  return {
    elements: model.elements.filter((e) => e.technologies.includes(technology)),
    relationships: model.relationships.filter((r) =>
      r.technologies.includes(technology)
    ),
  }
}

/**
 * The software systems a technology touches: those that are, or hold, an element that has
 * it, and those that are, or hold, an end of a relationship that has it. Each once, external
 * ones included; a person is no system, and a deployment element belongs to none.
 */
export function systemsOf(model: Model, technology: string): Set<string> {
  const byId = new Map(model.elements.map((e) => [e.id, e]))
  const systemOf = (id: string): string | null => {
    for (
      let e = byId.get(id);
      e;
      e = e.parent ? byId.get(e.parent) : undefined
    ) {
      if (e.kind === "software_system") return e.id
    }
    return null
  }
  const { elements, relationships } = ownersOf(model, technology)
  return new Set(
    [
      ...elements.map((e) => e.id),
      ...relationships.flatMap((r) => [r.source, r.target]),
    ]
      .map(systemOf)
      .filter((id): id is string => id !== null)
  )
}

/** Model's figure beside a technology's own: how many software systems it touches. */
function Systems({ workspace, subjectId }: DetailSectionProps) {
  const model = useModelData(workspace).data
  return model ? (
    <Figure label="Systems" value={systemsOf(model, subjectId).size} />
  ) : null
}

/**
 * What has a technology: the elements and relationships of the model that name it, each a
 * link to where it is edited. Model's part of a technology's details in the catalogue.
 */
function Usage({ workspace, subjectId }: DetailSectionProps) {
  const { data: model, isPending, isError } = useModelData(workspace)
  if (isPending) {
    return <Skeleton className="h-9" />
  }
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          The model could not be loaded, so what has it is not known.
        </AlertDescription>
      </Alert>
    )
  }
  const { elements, relationships } = ownersOf(model, subjectId)
  if (elements.length + relationships.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No element and no relationship has it.
      </p>
    )
  }
  const labels = labelsOf(model)
  const base = modulePath(workspace, "model")
  return (
    <ul className="grid gap-1.5 text-sm">
      {elements.map((e) => (
        <li key={e.id} className="min-w-0">
          <Link to={`${base}${scopeHref(e.id)}`} className={link}>
            {labels.get(e.id) ?? e.name}
          </Link>
          <span className="block text-xs text-muted-foreground">
            {kindInfo(e.kind)?.singular}
          </span>
        </li>
      ))}
      {relationships.map((r) => (
        <li key={r.id} className="min-w-0">
          <Link
            to={`${base}${inventoryHref("relationships", { relationship: r.id })}`}
            className={link}
          >
            {labels.get(r.source) ?? "?"} → {labels.get(r.target) ?? "?"}
          </Link>
          <span className="block text-xs text-muted-foreground">
            Relationship{r.description ? `: ${r.description}` : ""}
          </span>
        </li>
      ))}
    </ul>
  )
}

export const technologySections: DetailSection[] = [
  { subject: TECHNOLOGY_SUBJECT, title: "Assigned to", Section: Usage },
  {
    subject: TECHNOLOGY_SUBJECT,
    title: "Systems",
    place: "metrics",
    Section: Systems,
  },
]
