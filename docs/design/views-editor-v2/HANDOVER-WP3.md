# Handover WP3 — Contextual element and relationship editing

**Status: complete.** Builds on WP1 and WP2.

## What changed for the user

| Work item | Result | Where |
|---|---|---|
| WP3.1 Selection | A selected card or line keeps its outline, and a small bar appears near the top of the canvas with its name and what can be done with it: the way one level down, "Details", while editing "Remove from view", and a cross. Escape, the cross or a click on the empty canvas clears the selection. The details panel opens only when asked for and closes independently. | `SelectionBar.tsx`, `Canvas.tsx` |
| WP3.2 Element inspector | Kind, name, description, technology and where the element lies; "Open in Model"; "Open component diagram" / "Open container diagram" (or "Create a …" when there is none); "Relationships in this view", each line that touches the card as incoming or outgoing, leading to that relationship. While editing: "Edit in the model…" and, apart from it under its own rule, "Remove from view" with the sentence "Takes the card off this view only. The model element and its relationships are not changed." | `Inspector.tsx`, `ElementInView.tsx` |
| WP3.3 Relationship inspector | The relationship's description as its heading, source and target (each selects its card), technology, the sentence on what belongs to the model and what to the view, "Open in Model" and, while editing, "Edit in the model…". `relationshipActions` is the slot WP4 puts routing into. A line for several relationships lists them. | `Inspector.tsx`, `DerivedLine.tsx` |
| WP3.4 Add elements | "Add element" opens a panel: a search over name, parent and kind; "Missing from this view" (what the model suggests), "Eligible" and "Already in this view" (marked "Added"). Only what the server would accept is offered (`addableElements`, unchanged). An added card moves from one list to the other, the status counts the change, a refusal shows above the canvas. | `AddPanel.tsx` |
| WP3.5 Arrange and notifications | Arrange is one button in Edit mode and one undo step. What the model changed under the view is a compact notice in the canvas's corner, in Edit mode only: "1 element not shown · Review" opens the picker; "N elements no longer fit · Review" opens the existing decisions (Remove / Keep). Its cross puts it away until the pending lists change. Nothing is added or arranged by viewing. | `CompactNotice.tsx`, `Notice.tsx` (`noticeSummary`) |
| WP3.6 Drill-down | "Containers" / "Components" on the selection bar, in the details panel, on the card on hover and in the right-click menu, in both modes. The view opened this way starts in View mode. Add, remove, arrange and the notice's decisions are undo steps and count in the status. | `Canvas.tsx` (`DrillDown`), `ZoomIn.tsx` (unchanged) |

## Acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| Selected nodes and edges show relevant actions without a permanent inspector | pass | `wp3-view-node.png`, `wp3-edit-node.png`; the panel was closed until "Details" was pressed |
| Selection can be cleared, inspector dismissed; read-only exploration stays read-only | pass | Browser run: a click on the canvas cleared the selection and left the panel; in View mode neither the bar nor the panel offers Remove or Edit |
| Add element is discoverable, searchable, limited to eligible elements; feedback clear | pass | `wp3-add.png`, `wp3-added.png`; search "audit" left one Add button; after adding, the card count rose by one, the status read "Saved · 1 change", the notice went |
| Removing from a view is distinct from editing/deleting the model; model access remains | pass | "Remove from view" on the bar and in the panel with its sentence; the element was still in `GET /model` afterwards; "Open in Model" and "Edit in the model…" are separate |
| Arrange explicit; compact notice can be acted on or dismissed | pass | `wp3-arranged.png`; the notice's Review opened the picker; no notice in View mode |
| Drill-down works; undo/redo and status consistent for the new actions | pass | "Components" on Order Service opened "Order Service: components" in View mode (`wp3-components.png`); undo and redo of add, remove and arrange each restored the stored layout |

## Verification performed

- `npx vitest run`: 59 files, 509 tests pass. New: `AddPanel.test.tsx`, the summary cases in `Notice.test.tsx`; `Inspector.test.tsx` covers the element and relationship details in both modes.
- `npx tsc --noEmit`, `npx eslint src`: clean.
- Browser run on the container diagram of the showcase (script output kept in the session): 24 checks, all as expected: bar and panel in View mode, relationship reached from the panel, clearing, notice absent in View mode, Review, search, add, undo and redo of the add, remove from the bar, model untouched, undo of the remove, arrange and its undo, the right-click menu in Edit mode, the relationship panel, drill-down.

## Deviations and notes

- **No "Remove from view" for a relationship.** The mockup shows one. A view never stores which relationships exist (ground rule of the Views module): a line is on a view because its two ends are. What exists is deleting the relationship from the model: in Edit mode on the right-click menu ("Delete from the model…") and in Model's form, both asking first and saying that it goes from every view.
- **Undoing an added suggestion does not bring the suggestion back.** A card that leaves through undo, redo or import is remembered as taken off by hand, so the notice does not offer it again; it stays in the picker under "Eligible".
- The legend lies on the canvas (top left) and can be switched off in the toolbar; a fit keeps its row free.
- When the canvas changes size (a panel, the list, focus), the view is fitted again only if all of it was visible before; someone zoomed in keeps their place.

## Next

WP4: sixteen connection points on a card, routing per line, arc jumps at crossings, label placement.
