import { ChevronRightIcon, PanelLeftIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import type { Model, ViewDetail } from "@/api/types"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useShellLayout } from "@/shell/layout"
import { KIND_LABEL } from "./kinds"
import { scopeLabel } from "./Library"

/**
 * The head of an open view: where it lies (Views, its C4 level, what it is about), its name
 * and its description, with the view's actions on the right. In focus only the name and the
 * actions stay. While the list of views is folded away, a button brings it back.
 */
export function ViewHeader({
  view,
  model,
  workspaceName,
  children,
}: {
  view: ViewDetail
  model: Model
  workspaceName: string
  /** The actions of the view, on the right. */
  children?: ReactNode
}) {
  const shell = useShellLayout()
  const scope = scopeLabel(view, model, workspaceName)
  return (
    <header className="flex shrink-0 items-center gap-3 border-b bg-background px-4 py-2.5">
      {shell.list || shell.focus ? null : (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Show the list of views"
                onClick={() => shell.setList(true)}
              />
            }
          >
            <PanelLeftIcon />
          </TooltipTrigger>
          <TooltipContent>Show the list of views</TooltipContent>
        </Tooltip>
      )}
      <div className="min-w-0 flex-1">
        {shell.focus ? null : (
          <nav
            aria-label="Where this view lies"
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <Link to="?" className="hover:text-foreground hover:underline">
              Views
            </Link>
            <ChevronRightIcon aria-hidden className="size-3" />
            <span>{KIND_LABEL[view.kind]}</span>
            <ChevronRightIcon aria-hidden className="size-3" />
            <span className="truncate">{scope}</span>
          </nav>
        )}
        <h1 className="truncate text-lg leading-tight font-semibold tracking-tight">
          {view.name}
        </h1>
        {view.description && !shell.focus ? (
          <p className="truncate text-xs text-muted-foreground">
            {view.description}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </header>
  )
}

/** A button of the head or a toolbar that is only an icon: its name is its tooltip. */
export function IconAction({
  label,
  children,
  ...props
}: { label: string } & React.ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={label}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
