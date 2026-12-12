# views-editor-v2 — UI/UX handoff

Scope: condensed visual design and user-facing interaction overview only. SHARED.md and the five WP specifications are authoritative. No storage, JSON schema, architecture, or implementation approach is prescribed; the requested transfer formats are explicit UX requirements.

## WP1 — Canvas-first workspace and navigation
Screens 01–05, 12–13. Keep the current askRuedi identity and C4 element hierarchy. Make the active diagram title, type and scope visible. Collapse the left navigation; do not open an inspector by default. Provide a focus mode, zoom controls, fit-to-view, and a minimap. Use the same layout for landscape, context, containers and components. The library should show clear view types and previews. Acceptance: opening any view uses the available canvas; navigation can be restored without losing orientation.

## WP2 — Separate View and Edit
Screens 04–07, 10, 14. Open diagrams in View mode. View mode supports exploration, selection, search, zoom, pan and read-only details. Edit mode reveals editing actions. Provide a clear Done action and a visible change status; do not lose edits silently when leaving. Undo and redo are adjacent, have tooltips and disabled states when unavailable; expose standard keyboard shortcuts. View name and description are in the settings dialog, not a persistent form; deliberately confirmed settings/import operations are exceptions to the read-only canvas. Acceptance: no accidental edits in View mode; settings and selection panels can be closed independently; the canvas remains prominent.

## WP3 — Contextual editing
Screens 06–09. Selecting an element or relationship reveals only relevant actions; dismiss selection with Escape or a canvas click. Keep the inspector optional. Add element opens a searchable picker. Arrange is an explicit action. Compact notifications can be reviewed or dismissed. Distinguish “Remove from view” from actions that edit or delete model elements in visible wording. Acceptance: selection, adding, arranging, and navigation between C4 levels are discoverable without a permanent properties panel.

## WP4 — Relationships and line jumps
Screens 07–08 and connection-point detail 17. Standard rectangular nodes have 16 perimeter attachment points (four corners and three quarter-interval points on each side), matching verified draw.io defaults. Use comparable draw.io patterns for other existing shapes where applicable. See WP4 for source references. Reveal them contextually in Edit mode only; allow dragging existing endpoints between points on the same node, with snap feedback and undo/redo. Keep relationship meaning unchanged and preserve manually selected points through movement, arrangement and reopening. No global line-style selector. Preserve C4 defaults for appearance. Local relationship routing choices: C4 default, rounded orthogonal, orthogonal, straight, curved. Offer reset to default. Show small arc-shaped jumps at crossings by default, so crossing lines are not mistaken for junctions. Do not offer a global jump toggle. Keep labels legible and clear of elements, crossings and other labels. Acceptance: crossings visibly use an arc; routing controls only appear for the selected relationship; no global style settings.

## WP5 — Creation and diagram transfer
Screens 11, 15–16 (screen 10 is WP2 settings). Use a compact creation dialog for C4 view type, scope where applicable, and name. Each diagram has its own Import / Export control in the header. Import: JSON only. Export: JSON, SVG, PNG. Present a file chooser, cancel and confirm for import, plus clear success or failure feedback. Export actions have explicit format labels. SVG/PNG preserve routes, endpoint positions and arc jumps without editor chrome or editing markers; supported JSON round trips retain layout. Acceptance: transfer is accessible from the active diagram; no unsupported file formats appear; the import dialog can be dismissed without a change.

## Visual and interaction checks
- Consistent button hierarchy, compact spacing, keyboard focus indicators, accessible labels and tooltips for icon-only actions.
- Do not rely on color alone for mode, selection, or status.
- Avoid overlapping labels, toolbars and diagram nodes; keep the canvas dominant.
- Preserve existing C4 colors and notation; example content in the mockups is illustrative.
- All screens are design references, not production-ready functionality. Import/export and undo/redo behavior is illustrated rather than implemented here.

## Screen index
- 01 — View library: Browse existing views by C4 level; create a view from one obvious action.
- 02 — System landscape: Explore systems and people in a canvas-first layout.
- 03 — System context: Use consistent navigation and framing across C4 levels.
- 04 — Container diagram — View mode: Read-only exploration with zoom, search, details on demand and per-diagram import/export.
- 05 — Container diagram — Edit mode: Explicit editing workspace with undo/redo, Add element, Arrange, selection and pan controls.
- 06 — Selected element: Reveal details and relevant actions only when an element is selected.
- 07 — Selected relationship: Expose relationship details and routing controls only for the selected relationship.
- 08 — Relationship routing: Choose local routing only; C4 appearance is fixed. Arc jumps are automatic.
- 09 — Add elements: Find and add relevant elements without leaving the diagram.
- 10 — View settings: Open name and description in a dedicated dialog; keep the canvas clear by default.
- 11 — Create view: Choose the C4 view kind, scope where applicable, and name.
- 12 — Component diagram: Use the same viewing and editing patterns at component level.
- 13 — Focus mode: Hide navigation and nonessential controls to maximize diagram area.
- 14 — Undo / redo and edit feedback: Show whether changes are present and whether undo or redo is available.
- 15 — Import / Export: A per-diagram menu: Import JSON; Export JSON, SVG or PNG.
- 16 — Import JSON dialog: Choose a JSON file, review the selection, then confirm or cancel.

- 17 — Connection-point detail: Distribute attachment points as in draw.io; separate endpoints without adding permanent editing markers or configuration.
