import { Link } from "react-router-dom"
import { ArrowUpRightIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { DetailSection, DetailSectionProps } from "@/shell/module"
import { FINDING_VIEW_SUBJECT } from "../model/kinds"
import { useViewList } from "./queries"
import { viewHref } from "./useViews"

/** The view a finding of Model's health check concerns, by name, as a link that opens it. */
function ViewLink({ workspace, subjectId }: DetailSectionProps) {
  const views = useViewList(workspace)
  const view = views.data?.find((v) => v.id === subjectId)
  if (views.isPending) {
    return <Skeleton className="h-9" />
  }
  if (!view) {
    return (
      <p className="text-sm text-muted-foreground">
        This view is no longer in the workspace.
      </p>
    )
  }
  return (
    <Link
      to={viewHref(workspace, view.id)}
      className="inline-flex items-center gap-1 rounded-sm text-sm text-link hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {view.name}
      <ArrowUpRightIcon aria-hidden className="size-3.5" />
    </Link>
  )
}

/** Opens the view, where its notice offers to add what is missing or to dismiss it. */
function OpenView({ workspace, subjectId }: DetailSectionProps) {
  const view = useViewList(workspace).data?.find((v) => v.id === subjectId)
  return view ? (
    <Link to={viewHref(workspace, view.id)} className={buttonVariants()}>
      Open affected view
    </Link>
  ) : null
}

/** What Views adds to a finding of Model's health check that concerns a view. */
export const findingSections: DetailSection[] = [
  { subject: FINDING_VIEW_SUBJECT, title: "Affected view", Section: ViewLink },
  {
    subject: FINDING_VIEW_SUBJECT,
    title: "Open affected view",
    place: "actions",
    Section: OpenView,
  },
]
