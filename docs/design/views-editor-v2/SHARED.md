# Shared UI/UX requirements

Applies to WP1–WP5. Repository location: `docs/design/views-editor-v2/`.

## Scope and principles

- Canvas first: minimize permanent chrome and keep the diagram central.
- Progressive disclosure: show actions when relevant; keep the UI compact, calm and consistent with askRuedi.
- Separate read-only exploration from modification. View mode is the default for opening a diagram; explicitly opened and confirmed view settings or import operations are deliberate exceptions to the read-only canvas; they do not enable general canvas editing.
- Preserve existing model and view functionality unless the specification explicitly changes the user-facing interaction. Make “Remove from view” clearly distinct from changing or deleting a model element.
- Keep C4 conventions and the existing blue/grey hierarchy. No global line-style selector or jump toggle. Arc jumps are the default at crossings; local relationship routing is a layout control, not a global appearance preference.
- Standard rectangular nodes provide 16 perimeter connection points (four corners and three equally spaced interior points per side), using the verified draw.io defaults. Use comparable draw.io patterns for other existing shapes where applicable. Reveal attachment markers contextually in Edit mode only; endpoint changes are view layout adjustments with undo/redo, not changes to model relationship meaning. Preserve manual attachment positions through node movement, arrangement and reopening. See WP4 and detail 17.
- Do not introduce unrelated features. Technical choices belong to the implementing agent and existing project conventions; this document does not mandate a JSON schema, persistence strategy, library, or architecture.

## Shared interaction contract

| State | Expected behavior |
|---|---|
| Library | Browse and filter by C4 level, open a view, discover create action. |
| View mode | Explore, pan, zoom, fit, search, select and inspect read-only details; no accidental diagram or model modification. |
| Edit mode | Explicit editing actions, history controls, contextual editing and visible change status; Done exits editing without silent loss. |
| Contextual inspector | Optional, dismissible, selection-specific; does not open by default or become a permanent view-properties form. |
| View settings | Dedicated dialog for view name and description; clear confirm/cancel; no persistent settings form. |
| Focus mode | Maximize diagram space; provide obvious exit and restore navigation/orientation. |
| Import/export | Scoped to the active diagram; export is non-mutating and represents the diagram without editing markers; import requires file selection and explicit confirmation. |

## Visual quality and accessibility

Use consistent typography, button hierarchy, spacing and existing app identity. Preserve legible node and relationship labels; avoid overlays that obscure essential information. Make tooltips and accessible names available for icon-only controls, show visible focus, and do not communicate state by color alone. Keyboard interaction must not accidentally trigger canvas actions when typing in a form. Use explicit empty, disabled, success and failure states when relevant. Prefer an existing familiar pattern over inventing another control.

## Cross-WP responsibilities

- WP1 owns the shell and library; later WPs populate the controls shown in reference screens.
- WP2 owns mode transitions, history controls and view settings. WP3/4 extend the history behavior to their edit actions; WP5 must preserve the mode and change-feedback contract.
- WP3 owns contextual selection and inspectors; WP4 adds relationship routing to that surface.
- WP5 owns view creation and transfer. Import and saved view settings are explicit confirmed actions, not permission to edit generally in View mode. No technical import semantics are prescribed here.

## Verification and handover

Each WP is complete when its own acceptance criteria are checked in the running application and existing relevant flows still work. Capture representative screenshots and compare to the referenced mockups. Record checks actually run, failures, remaining gaps and deviations with rationale. Do not mark a WP complete if a mandatory requirement remains unresolved. At the end of WP<n>, the implementing agent writes its actual results to `docs/design/views-editor-v2/HANDOVER-WP<n>.md`. The same agent continues directly to the next WP, using the handover as a persistent checkpoint. If context is compacted or the session is interrupted, read the available handovers and verify the repository state before resuming; do not reimplement completed work. Handover files are implementation outputs, not design inputs.

## Asset index

| Screen | Mockup | Primary WP |
|---|---|---|
| 01 | [Library](assets/mockups/01-library.png) | 1 |
| 02 | [Landscape](assets/mockups/02-landscape.png) | 1 |
| 03 | [Context](assets/mockups/03-context.png) | 1 |
| 04 | [View mode](assets/mockups/04-view.png) | 1, 2, 5 |
| 05 | [Edit mode](assets/mockups/05-edit.png) | 2, 3 |
| 06 | [Selected element](assets/mockups/06-node.png) | 3 |
| 07 | [Selected relationship](assets/mockups/07-edge.png) | 3, 4 |
| 08 | [Relationship routing](assets/mockups/08-lines.png) | 4 |
| 09 | [Add elements](assets/mockups/09-add.png) | 3 |
| 10 | [Settings](assets/mockups/10-settings.png) | 2 |
| 11 | [Create view](assets/mockups/11-new.png) | 5 |
| 12 | [Components](assets/mockups/12-components.png) | 1, 3 |
| 13 | [Focus](assets/mockups/13-focus.png) | 1 |
| 14 | [History and feedback](assets/mockups/14-history.png) | 2 |
| 15 | [Import/export](assets/mockups/15-transfer.png) | 5 |
| 16 | [Import dialog](assets/mockups/16-import.png) | 5 |
| 17 | [Connection-point detail](assets/mockups/17-connection-points.svg) | 4 |

The gallery includes an additional arc-jump detail. Screens under `assets/current/` are the original UI, not V2 targets.
