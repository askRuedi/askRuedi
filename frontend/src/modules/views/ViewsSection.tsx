import { Link } from "react-router-dom"

import type { DetailSection, DetailSectionProps } from "@/shell/module"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { ELEMENT_SUBJECT } from "../model/kinds"
import { KIND_LABEL } from "./kinds"
import { useViewsOf } from "./queries"
import { viewHref } from "./useViews"
import type { View } from "@/api/types"

/** The views of an element, each a link that opens the view with the element selected. */
export function ViewLinks({
  workspace,
  elementId,
  views,
}: {
  workspace: string
  elementId: string
  views: View[]
}) {
  if (views.length === 0) {
    return <p className="text-sm text-muted-foreground">Not on any view yet.</p>
  }
  return (
    <ul className="grid gap-1">
      {views.map((view) => (
        <li key={view.id}>
          <Link
            to={viewHref(workspace, view.id, {
              type: "element",
              id: elementId,
            })}
            className="flex items-baseline gap-2 rounded-sm text-sm hover:underline focus-visible:underline focus-visible:outline-none"
          >
            <span className="min-w-0 truncate">{view.name}</span>
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
              {KIND_LABEL[view.kind]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Model's inspector, below an element: the views that show it and those scoped to it. */
function ViewsSection({ workspace, subjectId }: DetailSectionProps) {
  const views = useViewsOf(workspace, subjectId)
  if (views.isPending) {
    return <Skeleton className="h-9" />
  }
  if (views.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          The views could not be loaded: {views.error.message}
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <ViewLinks workspace={workspace} elementId={subjectId} views={views.data} />
  )
}

export const viewsSection: DetailSection = {
  subject: ELEMENT_SUBJECT,
  title: "Views",
  Section: ViewsSection,
}
