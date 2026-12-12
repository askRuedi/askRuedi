import type { Element, Model, Relationship, View } from "@/api/types"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
 * in Model, Containers or Components (to zoom in, where the card has one) and Copy
 * reference; while editing also Connect and Remove from view. A line for one relationship
 * offers Copy reference and, while editing, to delete the relationship from the model.
 */
export function CardMenu({
  menu,
  editing,
  removable,
  zoom,
  onOpenInModel,
  onZoom,
  onConnect,
  onCopy,
  onRemove,
  onDelete,
  onClose,
}: {
  menu: MenuAt
  /** While viewing, the menu only leads elsewhere; what changes something needs Edit mode. */
  editing: boolean
  /** Whether the card may go from this view. */
  removable: boolean
  /** The way down from the card: its name and the views already there. Null when there is none. */
  zoom: { label: string; deeper: View[] } | null
  onOpenInModel: (element: Element) => void
  /** Opens the view; without one, the form for a new view. */
  onZoom: (element: Element, view?: View) => void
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
            {zoom && zoom.deeper.length > 1 ? (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>{zoom.label}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56">
                  {zoom.deeper.map((view) => (
                    <DropdownMenuItem
                      key={view.id}
                      onClick={() => onZoom(menu.element, view)}
                    >
                      {view.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ) : zoom ? (
              <DropdownMenuItem
                onClick={() => onZoom(menu.element, zoom.deeper[0])}
              >
                {zoom.label}
              </DropdownMenuItem>
            ) : null}
            {editing ? (
              <DropdownMenuItem onClick={() => onConnect(menu.element)}>
                Connect
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onClick={() => onCopy(menu)}>
              Copy reference
            </DropdownMenuItem>
            {editing ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={!removable}
                  onClick={() => onRemove(menu.element)}
                >
                  Remove from view
                </DropdownMenuItem>
              </>
            ) : null}
          </>
        ) : (
          <>
            <DropdownMenuItem onClick={() => onCopy(menu)}>
              Copy reference
            </DropdownMenuItem>
            {editing ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onDelete(menu.relationship)}
                >
                  Delete from the model…
                </DropdownMenuItem>
              </>
            ) : null}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
