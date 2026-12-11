# Handover WP1 — Canvas-first workspace and navigation

**Status: complete.** Branch `feat/views-editor-v2`.

## What changed for the user

| Work item | Result | Where |
|---|---|---|
| WP1.1 View library | Without an open view, Views shows a library: one card per view with a small picture of its layout, its C4 level and what it is about, in the order of the levels. Chips above the cards filter by level and count the views of each. "New view" is the one primary action. | `frontend/src/modules/views/Library.tsx` |
| WP1.2 Workspace shell | An open view has a head with where it lies (Views › level › scope), its name and its description. The right-hand pane of the frame is gone for Views (`hasDetails: () => false`): the canvas has the whole width. The view's form is behind the gear button; what is selected opens a panel on the canvas that its cross closes. Both are the existing forms, kept until WP2/WP3 give them their final shape. | `ViewHeader.tsx`, `SidePanel.tsx`, `Canvas.tsx`, `index.ts`, `panes.tsx` |
| WP1.3 Collapsible navigation | The list of views keeps its sections per C4 level and marks the open view. A button in its head folds it away; a button at the left of the view's head (and of the library's) brings it back. "All views" leads to the library. The open view and its address are untouched by folding. | `ViewList.tsx`, `shell/layout.ts`, `shell/WorkspaceShell.tsx` |
| WP1.4 Canvas controls | Zoom out, the zoom in percent (a click returns to 100%), zoom in and fit, as one compact group bottom left; a smaller minimap bottom right. A fit keeps both free. Pan and wheel zoom are unchanged. | `ZoomControls.tsx`, `Canvas.tsx` (`FIT`, `MINIMAP`) |
| WP1.5 Focus mode | The button at the right of the head hides the top bar, the rail and the list, and shortens the head to the view's name; the same button (now "Leave focus") restores everything as it was. Going to another module ends focus. | `shell/layout.ts`, `WorkspaceShell.tsx`, `ViewHeader.tsx` |

The fold and the focus are state of the workspace frame (`ShellLayoutContext`), reset when
another module is shown. No other module uses them, and their panes are unchanged.

## Acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| Library shows existing views, grouped by C4 type, with preview/scope and an obvious create action | pass | `assets/implementation/wp1-library.png`; cards are ordered by level, each names level and scope; level chips filter |
| Landscape, context, container and component views share the shell and show title/type/scope | pass | `wp1-landscape.png`, `wp1-context.png`, `wp1-container.png`, `wp1-component.png` |
| Opening a diagram leaves no persistent properties editor on the right | pass | same screenshots: no right pane until something is selected or the gear is pressed |
| Left navigation collapses and restores without losing the active diagram | pass | `wp1-collapsed.png` (list folded, view still open, restore button left of the head) |
| Pan, zoom, fit and minimap usable; focus enters and exits predictably | pass | `wp1-focus.png`; fit pressed in focus in the browser run |
| Existing navigation and access to existing functions still work | pass | list links, row actions (copy reference, delete), Add element, Arrange, the notice, the element/relationship forms and the view form are all reachable; 507 unit tests pass |

## Verification performed

- `npx vitest run`: 57 files, 507 tests pass. New: `CreateView.test.tsx`, the `creatingOf` cases in `useViews.test.ts`, the library/fold cases in `ViewList.test.tsx`.
- `npx tsc --noEmit`, `npx eslint src`: clean.
- In the running application (packaged backend with the Acme Corp showcase, Vite in front), with Chrome driven by Playwright at 1536×960: the library, each of the four levels, fold and restore of the list, focus and leaving it, a selection opening the panel, the dialog of a new view.

## Deviations and notes

- **Create dialog pulled forward.** The old "+" was a menu of four kinds leading to a form in the right pane. With that pane gone, keeping "the existing creation flow" would have meant a throw-away menu plus form-in-a-dialog. The dialog of WP5.1 (level, scope, name) was built now instead: `CreateView.tsx`. A new view no longer asks for a description at creation; it is set in the view's settings. `?new=<kind>&scope=<id>` still opens it, so the links from Model keep working, and it can now open over an open view.
- **Library grouping.** The mockup shows a flat grid; the criterion asks for grouping by C4 type. The cards are ordered by level and labelled with it, and the chips filter by level. No section headings, which would cost a row per level for one card each.
- The list's section headings are now the level names of the mockup ("Container diagram", "Component diagram") instead of "Containers" and "Components".
- Relationship lines stay solid, as `design/DESIGN.md` has them; the mockups draw them dashed (see WP4).

## Known gaps handed to later WPs

- The toolbar is still the old one (legend, Add element, Arrange always visible); editing is still possible without an Edit mode. WP2.
- The panel for a selection still holds Model's whole form and opens on every selection. WP3.
- The backend already carries what WP2, WP4 and WP5 need (commit "sixteen attachment points…"): `sourceAt`/`targetAt`/`routing` on a line, `PUT /views/{id}/layout`, MCP `view_set_layout`. The frontend does not use them yet.

## Next

WP2: View and Edit modes, undo/redo on the layout endpoint, the settings dialog.
