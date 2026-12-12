import { ArrowLeftIcon, ExternalLinkIcon, PencilIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import type { Element, Model, Relationship, ViewDetail } from "@/api/types"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { DetailSections } from "@/shell/DetailSections"
import { modulePath } from "@/shell/module"
import { useHrefOf } from "@/shell/ModulesContext"
import { c4TypeName, PALETTE, paletteRowOf } from "../model/c4Colour"
import { ElementForm } from "../model/ElementForm"
import { ELEMENT_SUBJECT, kindInfo, labelOf } from "../model/kinds"
import { SelectionLinks, type SelectionTarget } from "../model/links"
import { RelationshipForm } from "../model/RelationshipForm"
import { Relationships } from "../model/Relationships"
import { DerivedLine } from "./DerivedLine"
import { SidePanel } from "./SidePanel"
import { type OnView, viewHref } from "./useViews"

/** What a link in one of Model's forms leads to when the form is shown on this view. */
function onViewOf(target: SelectionTarget): OnView {
  if ("element" in target) return { type: "element", id: target.element }
  if ("relationship" in target) {
    return { type: "relationship", id: target.relationship }
  }
  return { type: "newRelationship", source: target.newRelationshipFrom }
}

/** What names a selection for the model form that is open on it; another selection shows its details again. */
export function formKey(on: OnView): string {
  return on.type === "nothing"
    ? ""
    : `${on.type}:${"id" in on ? on.id : on.source}`
}

/** A fact of the selected thing: what it is called and what it is. */
export function Fact({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/** The small coloured word above a name that says what kind of thing is selected. */
export function KindBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center rounded bg-primary/10 px-1.5 text-[11px] font-semibold text-primary">
      {children}
    </span>
  )
}

const wide = "w-full justify-center"

/** "Open in Model": the way from the view to the thing itself, in the module that owns it. */
export function OpenInModel({ href }: { href: string | undefined }) {
  if (!href) return null
  return (
    <Link
      to={href}
      className={cn(buttonVariants({ variant: "outline" }), wide)}
    >
      <ExternalLinkIcon data-icon="inline-start" />
      Open in Model
    </Link>
  )
}

/**
 * The details of what is selected on the view, in the panel beside the canvas. They are
 * read-only: what the model says about the element or relationship. While editing, "Edit in
 * the model" swaps them for Model's own form, which changes the model and so every view;
 * `actions` are what can be done with the selection as a part of this view. The panel is
 * only there while asked for, and its cross closes it without touching the selection.
 */
export function Inspector({
  workspace,
  view,
  model,
  on,
  select,
  editing,
  form,
  onForm,
  onClose,
  elementActions,
  relationshipActions,
}: {
  workspace: string
  view: ViewDetail
  model: Model
  on: OnView
  select: (on: OnView) => void
  editing: boolean
  /** The selection whose model form is open, as `formKey` names it; null for the details. */
  form: string | null
  onForm: (key: string | null) => void
  onClose: () => void
  /** What the view offers for a selected element, below its details. */
  elementActions?: (element: Element) => ReactNode
  /** What the view offers for a selected relationship, below its details. */
  relationshipActions?: (relationship: Relationship) => ReactNode
}) {
  const hrefOf = useHrefOf(workspace)
  const setForm = onForm
  const key = formKey(on)
  const inForm = editing && form === key
  const clear = () => select({ type: "nothing" })

  const editInModel = editing ? (
    <Button variant="outline" className={wide} onClick={() => setForm(key)}>
      <PencilIcon data-icon="inline-start" />
      Edit in the model…
    </Button>
  ) : null

  const modelForm = (children: ReactNode) => (
    <SelectionLinks.Provider
      value={(target) => viewHref(workspace, view.id, onViewOf(target))}
    >
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b bg-muted/50 px-3 py-1.5">
          <Button variant="ghost" size="xs" onClick={() => setForm(null)}>
            <ArrowLeftIcon data-icon="inline-start" />
            Details
          </Button>
          <p className="text-xs text-muted-foreground">
            Changes the model, in every view.
          </p>
        </div>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </SelectionLinks.Provider>
  )

  if (on.type === "element") {
    const element = model.elements.find((e) => e.id === on.id)
    const info = element && kindInfo(element.kind)
    if (!element || !info) {
      return (
        <SidePanel title="Element details" onClose={onClose}>
          <Message>
            This element is not in the workspace. It may have been deleted.
          </Message>
        </SidePanel>
      )
    }
    const row = paletteRowOf(model, element)
    return (
      <SidePanel title="Element details" onClose={onClose}>
        {inForm ? (
          modelForm(
            <ElementForm
              key={element.id}
              workspace={workspace}
              model={model}
              info={info}
              element={element}
              deletable={false}
              onCreated={(created) =>
                select({ type: "element", id: created.id })
              }
              onDeleted={clear}
              onCancel={() => setForm(null)}
            >
              <Relationships model={model} element={element} />
              <DetailSections
                workspace={workspace}
                subject={ELEMENT_SUBJECT}
                subjectId={element.id}
              />
            </ElementForm>
          )
        ) : (
          <div className="grid gap-4 p-4">
            <div className="grid justify-items-start gap-1.5">
              <KindBadge>
                {row
                  ? PALETTE[row].label
                  : (c4TypeName(element.kind) ?? info.singular)}
              </KindBadge>
              <h3 className="text-lg leading-tight font-semibold [overflow-wrap:anywhere]">
                {element.name}
              </h3>
              {element.description?.trim() ? (
                <p className="text-sm text-muted-foreground">
                  {element.description.trim()}
                </p>
              ) : null}
            </div>
            <dl className="grid gap-3">
              {element.technology ? (
                <Fact label="Technology">{element.technology}</Fact>
              ) : null}
              {element.parent ? (
                <Fact label="Part of">{labelOf(model, element.parent)}</Fact>
              ) : null}
            </dl>
            <div className="grid gap-2">
              {/* The element where it sits in the model, with its details beside it. */}
              <OpenInModel
                href={`${modulePath(workspace, "model")}?element=${encodeURIComponent(element.id)}`}
              />
              {editInModel}
            </div>
            {elementActions?.(element)}
          </div>
        )}
      </SidePanel>
    )
  }

  if (on.type === "relationship") {
    const relationship = model.relationships.find((r) => r.id === on.id)
    if (!relationship) {
      return (
        <SidePanel title="Relationship details" onClose={onClose}>
          <Message>
            This relationship is not in the workspace. It may have been deleted.
          </Message>
        </SidePanel>
      )
    }
    const end = (id: string) => {
      const onView = view.elements.some((e) => e.element === id)
      const name = labelOf(model, id)
      return onView ? (
        <button
          type="button"
          className="text-left underline-offset-2 hover:underline"
          onClick={() => select({ type: "element", id })}
        >
          {name}
        </button>
      ) : (
        name
      )
    }
    return (
      <SidePanel title="Relationship details" onClose={onClose}>
        {inForm ? (
          modelForm(
            <RelationshipForm
              key={relationship.id}
              workspace={workspace}
              model={model}
              relationship={relationship}
              onCreated={(created) =>
                select({ type: "relationship", id: created.id })
              }
              onDeleted={clear}
              onCancel={() => setForm(null)}
            />
          )
        ) : (
          <div className="grid gap-4 p-4">
            <div className="grid justify-items-start gap-1.5">
              <KindBadge>Relationship</KindBadge>
              <h3 className="text-lg leading-tight font-semibold [overflow-wrap:anywhere]">
                {relationship.description?.trim() || "No description"}
              </h3>
            </div>
            <dl className="grid gap-3">
              <Fact label="Source">{end(relationship.source)}</Fact>
              <Fact label="Target">{end(relationship.target)}</Fact>
              {relationship.technology ? (
                <Fact label="Technology">{relationship.technology}</Fact>
              ) : null}
            </dl>
            {relationshipActions?.(relationship)}
            <p className="border-t pt-3 text-xs text-muted-foreground">
              Relationship meaning and direction belong to the model. Where the
              line runs belongs to this view.
            </p>
            <div className="grid gap-2">
              <OpenInModel href={hrefOf("relationship", relationship.id)} />
              {editInModel}
            </div>
          </div>
        )}
      </SidePanel>
    )
  }

  if (on.type === "line") {
    const line = view.lines.find((l) => l.id === on.id)
    return (
      <SidePanel title="Line details" onClose={onClose}>
        <SelectionLinks.Provider
          value={(target) => viewHref(workspace, view.id, onViewOf(target))}
        >
          {line ? (
            <DerivedLine model={model} line={line} />
          ) : (
            <Message>This line is not on the view.</Message>
          )}
        </SelectionLinks.Provider>
      </SidePanel>
    )
  }

  if (on.type === "newRelationship" && editing) {
    return (
      <SidePanel title="New relationship" onClose={clear}>
        <SelectionLinks.Provider
          value={(target) => viewHref(workspace, view.id, onViewOf(target))}
        >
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
        </SelectionLinks.Provider>
      </SidePanel>
    )
  }

  return (
    <SidePanel title="Details" onClose={onClose}>
      <Message>
        Select an element or a relationship on the diagram to see its details.
      </Message>
    </SidePanel>
  )
}

function Message({ children }: { children: string }) {
  return <p className="p-4 text-sm text-muted-foreground">{children}</p>
}
