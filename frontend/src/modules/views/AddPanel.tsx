import { PlusIcon } from "lucide-react"
import { createElement, useState } from "react"

import type { Element, Model } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { elementIcon, kindInfo, labelOf } from "../model/kinds"

/** What a row says under the name: where the element lies in the model, and its kind. */
function hintOf(model: Model, element: Element): string {
  const parent = element.parent ? labelOf(model, element.parent) : null
  const kind = kindInfo(element.kind)?.singular ?? "Element"
  return parent ? `${parent} · ${kind}` : kind
}

function Row({
  model,
  element,
  children,
}: {
  model: Model
  element: Element
  children: React.ReactNode
}) {
  const Icon = elementIcon(element.kind, element.containerType)
  return (
    <li className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
        {Icon ? createElement(Icon, { className: "size-4" }) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {element.name}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {hintOf(model, element)}
        </span>
      </span>
      {children}
    </li>
  )
}

const heading =
  "text-xs font-semibold tracking-wider text-muted-foreground uppercase"

/**
 * The picker that puts existing elements of the model on the view: a search over what may
 * be added, with the elements the model suggests for this view first, and below it what is
 * on the view already. It creates nothing in the model.
 */
export function AddPanel({
  model,
  addable,
  suggested,
  onView,
  pending,
  onAdd,
  onAddSuggested,
  onDismissSuggested,
}: {
  model: Model
  /** What may be added to the view, in the order to list it. */
  addable: Element[]
  /** The ids among them that fit the view by its rule and are missing: the notice's. */
  suggested: string[]
  /** The elements on the view. */
  onView: Element[]
  /** A change is on its way: the buttons wait. */
  pending: boolean
  onAdd: (id: string) => void
  /** Adds every suggested element at once. */
  onAddSuggested: () => void
  /** Stops suggesting them: they stay addable by hand. */
  onDismissSuggested: () => void
}) {
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()
  const matches = (element: Element) =>
    needle === "" ||
    element.name.toLowerCase().includes(needle) ||
    hintOf(model, element).toLowerCase().includes(needle)
  const isSuggested = new Set(suggested)
  const first = addable.filter((e) => isSuggested.has(e.id) && matches(e))
  const rest = addable.filter((e) => !isSuggested.has(e.id) && matches(e))
  const there = onView.filter(matches)

  const add = (element: Element) => (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      aria-label={`Add ${element.name}`}
      onClick={() => onAdd(element.id)}
    >
      <PlusIcon data-icon="inline-start" />
      Add
    </Button>
  )

  return (
    <div className="grid gap-4 p-4">
      <p className="text-sm text-muted-foreground">
        Add existing model elements to this view. This does not create new model
        elements.
      </p>
      <Input
        type="search"
        aria-label="Search eligible elements"
        placeholder="Search eligible elements…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {first.length > 0 ? (
        <section aria-label="Suggested" className="border-t pt-3">
          <div className="flex items-center gap-2">
            <h3 className={heading}>Missing from this view · {first.length}</h3>
          </div>
          <ul>
            {first.map((e) => (
              <Row key={e.id} model={model} element={e}>
                {add(e)}
              </Row>
            ))}
          </ul>
          {needle === "" ? (
            <div className="mt-1 flex flex-wrap gap-2">
              {first.length > 1 ? (
                <Button size="xs" disabled={pending} onClick={onAddSuggested}>
                  Add all {first.length}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="xs"
                disabled={pending}
                onClick={onDismissSuggested}
              >
                Don’t suggest again
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}
      <section aria-label="Eligible" className="border-t pt-3">
        <h3 className={heading}>Eligible · {rest.length}</h3>
        {rest.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            {needle
              ? "No eligible element matches."
              : first.length > 0
                ? "Nothing else fits this view."
                : "Nothing more fits this view."}
          </p>
        ) : (
          <ul>
            {rest.map((e) => (
              <Row key={e.id} model={model} element={e}>
                {add(e)}
              </Row>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Already in this view" className="border-t pt-3">
        <h3 className={heading}>Already in this view · {there.length}</h3>
        <ul>
          {there.map((e) => (
            <Row key={e.id} model={model} element={e}>
              <span className="text-xs text-muted-foreground">Added</span>
            </Row>
          ))}
        </ul>
      </section>
    </div>
  )
}
