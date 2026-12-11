import { useCallback, useState } from "react"

import type { LineLayout, ViewDetail, ViewLayout, ViewLine } from "@/api/types"
import { useViewMutations } from "./queries"

/** Where a line attaches and how it runs, as the view stores it; null where it is automatic. */
export function lineLayoutOf(line: ViewLine): LineLayout {
  return {
    sourceSide: line.sourceSide ?? null,
    sourceAt: line.sourceAt ?? null,
    targetSide: line.targetSide ?? null,
    targetAt: line.targetAt ?? null,
    routing: line.routing ?? null,
  }
}

/** Whether a line has anything of its own: a point at either end, or a routing. */
export function isAutomatic(layout: LineLayout): boolean {
  return !layout.sourceSide && !layout.targetSide && !layout.routing
}

/**
 * Everything a view stores about how it looks: its cards with their positions and its lines
 * that are not automatic. What undo goes back to, and what an export of the view holds.
 */
export function layoutOf(view: ViewDetail): ViewLayout {
  return {
    elements: view.elements.map(({ element, x, y }) => ({ element, x, y })),
    lines: view.lines.flatMap((line) => {
      const layout = lineLayoutOf(line)
      // Only the line of exactly one relationship has a layout of its own.
      return line.relationships.length === 1 && !isAutomatic(layout)
        ? [{ relationship: line.relationships[0], ...layout }]
        : []
    }),
  }
}

/** One step that can be undone: what it is called, and the layout before and after it. */
export type Step = { label: string; before: ViewLayout; after: ViewLayout }

/** The steps taken and the steps undone, oldest first. */
export type Steps = { past: Step[]; future: Step[] }

export const NO_STEPS: Steps = { past: [], future: [] }

/** A step taken: it joins the past, and what was undone can no longer be redone. */
export function taken(steps: Steps, step: Step): Steps {
  // A step that changed nothing of the layout is not one.
  if (JSON.stringify(step.before) === JSON.stringify(step.after)) return steps
  return { past: [...steps.past, step], future: [] }
}

/** The last step moves to the future; nothing changes when there is none. */
export function undone(steps: Steps): Steps {
  const step = steps.past.at(-1)
  if (!step) return steps
  return { past: steps.past.slice(0, -1), future: [...steps.future, step] }
}

/** The step undone last moves back to the past. */
export function redone(steps: Steps): Steps {
  const step = steps.future.at(-1)
  if (!step) return steps
  return { past: [...steps.past, step], future: steps.future.slice(0, -1) }
}

/**
 * Undo and redo for the layout of one view. Every change of the layout is stored by the
 * server when it is made; a step remembers the layout before and after it, and undoing it
 * puts the earlier layout back through the same call an import uses. Changes to the model
 * (a relationship drawn or deleted, an element edited) are not steps.
 */
export function useHistory(
  workspace: string,
  viewId: string,
  onRefused: (error: unknown) => void
) {
  const { restore } = useViewMutations(workspace)
  const [steps, setSteps] = useState(NO_STEPS)

  const record = useCallback(
    (label: string, before: ViewDetail | undefined, after: ViewDetail) => {
      if (!before) return
      setSteps((now) =>
        taken(now, { label, before: layoutOf(before), after: layoutOf(after) })
      )
    },
    []
  )

  const go = (layout: ViewLayout, then: (steps: Steps) => Steps) => {
    if (restore.isPending) return
    restore.mutate(
      { id: viewId, layout },
      { onSuccess: () => setSteps(then), onError: onRefused }
    )
  }
  const last = steps.past.at(-1)
  const next = steps.future.at(-1)

  return {
    /** Remembers a change of the layout that was just stored. */
    record,
    /** What undo would take back, or null. */
    canUndo: last?.label ?? null,
    /** What redo would do again, or null. */
    canRedo: next?.label ?? null,
    /** The steps taken and not undone. */
    changes: steps.past.length,
    busy: restore.isPending,
    undo: () => last && go(last.before, undone),
    redo: () => next && go(next.after, redone),
    /** Forgets every step: editing is over. */
    clear: () => setSteps(NO_STEPS),
  }
}
