# Handover WP2 — View and Edit modes, undo/redo and settings

**Status: complete.** Builds on WP1 (`HANDOVER-WP1.md`).

## What changed for the user

| Work item | Result | Where |
|---|---|---|
| WP2.1 Default View mode | Every view opens in View mode. Cards cannot be dragged, lines cannot be drawn or reattached, Delete does nothing, the right-click menus only lead elsewhere (Open in Model, zoom in, Copy reference), and no connection point shows. Pan, zoom, fit, selecting, "Find element" (search the cards by name; the hit is selected and centred) and the read-only details stay. The toolbar says "Read-only". | `Canvas.tsx` (`mode`, the React Flow props), `CanvasToolbar.tsx`, `CardMenu.tsx`, `index.css` (`.react-flow.editing`) |
| WP2.2 Edit transition | A View / Edit switch in the head shows the mode; "Done" appears while editing and returns to View. Only then the toolbar shows undo, redo, Add element, Arrange and the select and pan tools. A status beside the switch says "Saved", "Saving…", "Saved · N changes" or "Last change not saved". Done and the switch wait while a change is on its way; the browser asks before the page is left with one in flight. | `Canvas.tsx` |
| WP2.3 History | Undo and Redo sit side by side, named after the step ("Undo: Move"), with the shortcut or "Nothing to undo" in the tooltip; unavailable ones are dimmed and marked `aria-disabled` but still explain themselves. Ctrl/⌘+Z, Ctrl/⌘+Shift+Z and Ctrl+Y work on the canvas and are ignored while typing or under a dialog, menu or popover. | `history.ts`, `CanvasToolbar.tsx`, `Canvas.tsx` (key handler) |
| WP2.4 View settings | The gear opens a dialog: level and scope as text, name and description as fields, Cancel and Apply (Apply only once something changed). A "Danger zone" holds "Delete view…", which asks again and says the model is untouched. A stale version offers Reload. | `ViewSettings.tsx` |
| WP2.5 Mode-safe details | "Details" in the toolbar (or on the selection bar) opens a panel that is read-only in both modes: kind, name, description, technology, where it lies, "Open in Model". Only while editing it offers "Edit in the model…", which swaps in Model's own form under the line "Changes the model, in every view". The panel's cross closes it and leaves the selection; Escape or the selection bar's cross clears the selection and leaves the panel. | `Inspector.tsx`, `SidePanel.tsx`, `SelectionBar.tsx` |

### How undo works

Every change of the layout is stored by the server when it is made, as before. A step
remembers the layout before and after it (`layoutOf`: every card with its position and every
line that is not automatic). Undo and redo send that layout to `PUT /views/{id}/layout`
(`ViewService.restore`), the same call JSON import uses in WP5. Steps so far: Move (one card,
several, a frame), Add element(s), Remove from view, Arrange, moving a line's end. Changes to
the model made from a view (a relationship drawn or deleted, an element edited) are not
steps. Leaving Edit forgets the steps.

## Acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| All four levels open in View mode; reading, selection and navigation change nothing | pass | Browser run: a drag and the Delete key in View mode leave `GET /views/{id}` identical; `wp2-view.png`, `wp2-view-selected.png`. The mode is state of the open view, so every level and every newly opened view starts in View. |
| Edit and Done visible and unambiguous; edits not silently lost | pass | `wp2-edit.png`; each change is stored at once, the status shows it, Done waits for a change in flight |
| Undo/Redo show available/disabled states and work by control and keyboard | pass | Browser run: both disabled on entering Edit; after a drag "Undo: Move" enabled and status "Saved · 1 change"; Ctrl+Z restored the stored layout, Ctrl+Shift+Z redid it, the button undid it again; `wp2-history.png` |
| Name/description change through the dialog; cancel leaves them | pass | Browser run: typed name + Cancel left the name; Description + Apply stored it; `wp2-settings.png` |
| Closing settings or details does not change the other state | pass | Browser run: Apply left Edit mode on; closing the panel kept the selection; `wp2-edit-details.png` |
| Existing view management reachable; canvas dominant | pass | Delete in the dialog and on the list rows, copy reference on the rows, create from list and library; no panel until asked for |

## Verification performed

- `npx vitest run`: 58 files, 501 tests pass at this commit. New: `history.test.ts`, `ViewSettings.test.tsx`, `Inspector.test.tsx`. Removed with their components: `ViewForm.test.tsx`, `ViewDetails.test.tsx`.
- `npx tsc --noEmit`, `npx eslint src`: clean.
- Backend (`ViewContentsApiTest`, `McpViewsTest`, `ViewRulesTest`, `McpTest`): pass, including "a layout puts a view back as it was".
- Browser run against the packaged backend (script output in the session): the sixteen checks listed above, all as expected. Ctrl+Z pressed inside the Name field of the settings dialog did not touch the canvas.

## Deviations and notes

- **"Saved", not "Unsaved changes".** The mockup shows "Unsaved changes" beside Done. Ruedi stores each change when it is made (REST and MCP share the services, and the rules live there), so there is no unsaved state to show or to lose. The status therefore reads "Saved · N changes" and "Saving…". Done is "I have finished", not "save".
- **Arrange no longer asks first.** It used to warn that the arrangement by hand is lost; it is now one undo away.
- **"Explore"** in the View toolbar is a label of the mode's one tool, not a button: there is nothing to switch to.
- Model's form is no longer open by default for a selection; it is one click away in Edit mode ("Edit in the model…") and not offered in View mode.
- Built in this step although it belongs to WP3 and is verified there: the selection bar, the Add element panel, the compact notice, "Relationships in this view", drill-down and "Remove from view" in the panel.

## Next

WP3: verify contextual editing end to end (select, inspect, add, remove, arrange, notice, drill-down) and fix what the run shows.
