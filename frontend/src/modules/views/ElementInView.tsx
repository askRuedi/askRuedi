import { ArrowRightLeftIcon, ChevronRightIcon, Trash2Icon } from "lucide-react"

import type { Element, Model, ViewDetail } from "@/api/types"
import { Button } from "@/components/ui/button"
import { KIND_LABEL } from "./kinds"
import { removableFromView } from "./removable"
import type { OnView } from "./useViews"
import { deeperViews, zoomKindOf } from "./zoom"
import type { ZoomIn } from "./ZoomIn"

/**
 * What a selected element is as a part of this view, below its details: the way one level
 * down, the lines that touch its card here, and, while editing, taking it off the view,
 * which is said apart from anything that would change the model.
 */
export function ElementInView({
  view,
  model,
  element,
  editing,
  zoom,
  select,
  onRemove,
}: {
  view: ViewDetail
  model: Model
  element: Element
  editing: boolean
  zoom: ZoomIn | null
  select: (on: OnView) => void
  onRemove: () => void
}) {
  const name = (id: string) =>
    model.elements.find((e) => e.id === id)?.name ?? "Unknown element"
  const describe = (ids: string[]) => {
    if (ids.length !== 1) return `${ids.length} relationships`
    return (
      model.relationships.find((r) => r.id === ids[0])?.description?.trim() ||
      "No description"
    )
  }
  const lines = view.lines.filter(
    (l) => l.source === element.id || l.target === element.id
  )
  const deeperKind = zoomKindOf(element.kind)
  const deeper = zoom ? deeperViews(zoom.views, element) : []

  return (
    <>
      {zoom && deeperKind ? (
        <Button
          variant="outline"
          className="w-full justify-center"
          onClick={() => zoom.go(element, deeper[0])}
        >
          <ChevronRightIcon data-icon="inline-start" />
          {deeper.length > 0
            ? `Open ${KIND_LABEL[deeperKind].toLowerCase()}`
            : `Create a ${KIND_LABEL[deeperKind].toLowerCase()}…`}
        </Button>
      ) : null}
      <section className="border-t pt-3">
        <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Relationships in this view
        </h4>
        {lines.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            No line touches this element here.
          </p>
        ) : (
          <ul>
            {lines.map((line) => {
              const outgoing = line.source === element.id
              return (
                <li key={line.id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    className="flex w-full items-start gap-2.5 rounded-md px-1 py-2 text-left hover:bg-muted"
                    onClick={() =>
                      select(
                        line.relationships.length === 1
                          ? { type: "relationship", id: line.relationships[0] }
                          : { type: "line", id: line.id }
                      )
                    }
                  >
                    <ArrowRightLeftIcon
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {name(outgoing ? line.target : line.source)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {outgoing ? "Outgoing" : "Incoming"} ·{" "}
                        {describe(line.relationships)}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      {editing && removableFromView(view, element.id) ? (
        <section className="grid gap-2 border-t pt-3">
          <Button
            variant="outline"
            className="w-full justify-center text-destructive hover:text-destructive"
            onClick={onRemove}
          >
            <Trash2Icon data-icon="inline-start" />
            Remove from view
          </Button>
          <p className="text-xs text-muted-foreground">
            Takes the card off this view only. The model element and its
            relationships are not changed.
          </p>
        </section>
      ) : null}
    </>
  )
}
