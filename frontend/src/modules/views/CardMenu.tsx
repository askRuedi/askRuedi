import type { Element, Model, Relationship } from "@/api/types"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { referenceOf } from "../model/reference"

/** What was right-clicked on the canvas, and where. */
export type MenuAt =
  | { type: "card"; x: number; y: number; element: Element }
  | { type: "line"; x: number; y: number; relationship: Relationship }

/** The line an agent needs to find a card's element over MCP, as Model words it. */
export function referenceOfCard(element: Element, workspace: string): string {
  return referenceOf(
    {
      type: "element",
      id: element.id,
      label: element.name,
      kind: element.kind,
    },
    workspace
  )
}

/** The line an agent needs to find a relationship over MCP. */
export function referenceOfRelationship(
  model: Model,
  relationship: Relationship,
  workspace: string
): string {
  const name = (id: string) =>
    model.elements.find((e) => e.id === id)?.name ?? id
  return `relationship "${name(relationship.source)} → ${name(relationship.target)}" id=${relationship.id} workspace=${workspace}`
}

/**
 * The right-click menu of a card or a line, opened where the pointer is. A card offers Open
 * in Model, Connect, Copy reference and Remove from view; a line for one relationship offers
 * Copy reference and Delete relationship.
 */
export function CardMenu({
  menu,
  removable,
  onOpenInModel,
  onConnect,
  onCopy,
  onRemove,
  onDelete,
  onClose,
}: {
  menu: MenuAt
  /** Whether the card may go from this view. */
  removable: boolean
  onOpenInModel: (element: Element) => void
  onConnect: (element: Element) => void
  onCopy: (menu: MenuAt) => void
  onRemove: (element: Element) => void
  onDelete: (relationship: Relationship) => void
  onClose: () => void
}) {
  return (
    <DropdownMenu open onOpenChange={(open) => !open && onClose()}>
      {/* The menu hangs from the pointer: an invisible anchor where it was clicked. */}
      <DropdownMenuTrigger
        aria-hidden
        tabIndex={-1}
        className="pointer-events-none fixed size-0 opacity-0"
        style={{ left: menu.x, top: menu.y }}
      />
      <DropdownMenuContent sideOffset={0} className="w-48">
        {menu.type === "card" ? (
          <>
            <DropdownMenuItem onClick={() => onOpenInModel(menu.element)}>
              Open in Model
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onConnect(menu.element)}>
              Connect
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onCopy(menu)}>
              Copy reference
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!removable}
              onClick={() => onRemove(menu.element)}
            >
              Remove from view
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onClick={() => onCopy(menu)}>
              Copy reference
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(menu.relationship)}
            >
              Delete relationship
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
