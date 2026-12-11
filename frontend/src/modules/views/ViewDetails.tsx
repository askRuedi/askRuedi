import { Link } from "react-router-dom"

import type { Model, ViewDetail } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { DetailSections } from "@/shell/DetailSections"
import { modulePath } from "@/shell/module"
import { ElementForm } from "../model/ElementForm"
import { ELEMENT_SUBJECT, kindInfo } from "../model/kinds"
import { SelectionLinks, type SelectionTarget } from "../model/links"
import { RelationshipForm } from "../model/RelationshipForm"
import { Relationships } from "../model/Relationships"
import { DerivedLine } from "./DerivedLine"
import { useViewMutations } from "./queries"
import { viewHref, type OnView } from "./useViews"

/** Whether Remove from view is offered: a card, and not the scope of a system context. */
export function removableFromView(view: ViewDetail, element: string): boolean {
  if (view.kind === "system_context" && view.scope === element) return false
  return view.elements.some((card) => card.element === element)
}

/** What a link in one of Model's forms leads to when the form is shown on this view. */
function onViewOf(target: SelectionTarget): OnView {
  if ("element" in target) return { type: "element", id: target.element }
  if ("relationship" in target) {
    return { type: "relationship", id: target.relationship }
  }
  return { type: "newRelationship", source: target.newRelationshipFrom }
}

/**
 * The right pane for something selected on an open view: Model's own forms, with the links
 * in them keeping the view open. Nothing selected is the view's own form, shown by the pane.
 */
export function ViewDetails({
  workspace,
  view,
  model,
  on,
  select,
}: {
  workspace: string
  view: ViewDetail
  model: Model
  on: OnView
  select: (on: OnView) => void
}) {
  const nothing = () => select({ type: "nothing" })
  return (
    <SelectionLinks.Provider
      value={(target) => viewHref(workspace, view.id, onViewOf(target))}
    >
      <Selected
        workspace={workspace}
        view={view}
        model={model}
        on={on}
        select={select}
        clear={nothing}
      />
    </SelectionLinks.Provider>
  )
}

function Selected({
  workspace,
  view,
  model,
  on,
  select,
  clear,
}: {
  workspace: string
  view: ViewDetail
  model: Model
  on: OnView
  select: (on: OnView) => void
  clear: () => void
}) {
  if (on.type === "element") {
    const element = model.elements.find((e) => e.id === on.id)
    const info = element && kindInfo(element.kind)
    if (!element || !info) {
      return (
        <Message>
          This element is not in the workspace. It may have been deleted.
        </Message>
      )
    }
    return (
      <div className="flex h-full flex-col">
        <Strip
          key={element.id}
          workspace={workspace}
          view={view}
          element={element.id}
          onRemoved={clear}
        />
        <div className="min-h-0 flex-1">
          <ElementForm
            key={element.id}
            workspace={workspace}
            model={model}
            info={info}
            element={element}
            deletable={false}
            onCreated={(created) => select({ type: "element", id: created.id })}
            onDeleted={clear}
            onCancel={clear}
          >
            <Relationships model={model} element={element} />
            <DetailSections
              workspace={workspace}
              subject={ELEMENT_SUBJECT}
              subjectId={element.id}
            />
          </ElementForm>
        </div>
      </div>
    )
  }
  if (on.type === "relationship") {
    const relationship = model.relationships.find((r) => r.id === on.id)
    if (!relationship) {
      return (
        <Message>
          This relationship is not in the workspace. It may have been deleted.
        </Message>
      )
    }
    return (
      <RelationshipForm
        key={relationship.id}
        workspace={workspace}
        model={model}
        relationship={relationship}
        onCreated={(created) =>
          select({ type: "relationship", id: created.id })
        }
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  if (on.type === "line") {
    const line = view.lines.find((l) => l.id === on.id)
    return line ? (
      <DerivedLine model={model} line={line} />
    ) : (
      <Message>This line is not on the view.</Message>
    )
  }
  if (on.type === "newRelationship") {
    return (
      <RelationshipForm
        key={`new:${on.source}`}
        workspace={workspace}
        model={model}
        source={on.source}
        onCreated={(created) =>
          select({ type: "relationship", id: created.id })
        }
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  return null
}

function Message({ children }: { children: string }) {
  return <p className="p-4 text-sm text-muted-foreground">{children}</p>
}

/** What can be done with a selected element as a part of this view, before its form. */
function Strip({
  workspace,
  view,
  element,
  onRemoved,
}: {
  workspace: string
  view: ViewDetail
  element: string
  onRemoved: () => void
}) {
  const { removeElements } = useViewMutations(workspace)
  return (
    <div className="grid gap-2 border-b px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          In this view
        </h2>
        {removableFromView(view, element) ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={removeElements.isPending}
            onClick={() =>
              removeElements.mutate(
                { id: view.id, ids: [element] },
                { onSuccess: onRemoved }
              )
            }
          >
            Remove from view
          </Button>
        ) : null}
        <Link
          to={`${modulePath(workspace, "model")}?element=${element}`}
          className={buttonVariants({ variant: "outline", size: "xs" })}
        >
          Open in Model
        </Link>
      </div>
      {removeElements.error ? (
        <Alert variant="destructive">
          <AlertDescription>{removeElements.error.message}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
