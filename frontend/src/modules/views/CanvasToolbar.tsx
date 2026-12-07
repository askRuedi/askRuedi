import { LayoutGridIcon } from "lucide-react"
import { useState } from "react"

import type { Element, Model } from "@/api/types"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import type { PaletteRow } from "../model/c4Colour"
import { AddElement } from "./AddElement"
import { Legend } from "./Legend"

/**
 * The row above the canvas: the legend, Add element and Arrange. Arrange asks first, since
 * it discards the arrangement made by hand; the question closes once `onArrange` settles.
 */
export function CanvasToolbar({
  onView,
  addable,
  model,
  adding,
  onAdd,
  arranging,
  onArrange,
}: {
  /** The palette rows of the cards on the view, for the legend. */
  onView: (PaletteRow | null)[]
  /** What may be added to the view, in the order to list it. */
  addable: Element[]
  model: Model
  /** An element is on its way onto the view. */
  adding: boolean
  onAdd: (id: string) => void
  /** The view is being arranged. */
  arranging: boolean
  /** Arranges the view; settles when the server has answered, either way. */
  onArrange: () => Promise<void>
}) {
  const [asking, setAsking] = useState(false)
  return (
    <div className="flex items-center gap-2 border-b px-3 py-2">
      <Legend rows={onView} />
      <div className="ml-auto flex items-center gap-2">
        <AddElement
          elements={addable}
          model={model}
          disabled={adding}
          onAdd={onAdd}
        />
        <Button variant="outline" size="sm" onClick={() => setAsking(true)}>
          <LayoutGridIcon data-icon="inline-start" />
          Arrange
        </Button>
      </div>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arrange this view again?</AlertDialogTitle>
            <AlertDialogDescription>
              Every card is placed anew. The arrangement made by hand is lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={arranging}>Cancel</AlertDialogCancel>
            <Button
              disabled={arranging}
              onClick={() => void onArrange().finally(() => setAsking(false))}
            >
              Arrange
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
