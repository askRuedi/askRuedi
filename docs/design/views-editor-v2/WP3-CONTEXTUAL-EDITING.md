# WP3 — Contextual element and relationship editing

**Depends on:** WP1–2  
**Next:** WP4 — Relationship routing

Read [SHARED.md](SHARED.md) first. This specification is limited to UI/UX.

## Visual references
- [05-edit](assets/mockups/05-edit.png)
- [06-node](assets/mockups/06-node.png)
- [07-edge](assets/mockups/07-edge.png)
- [09-add](assets/mockups/09-add.png)
- [12-components](assets/mockups/12-components.png)

See also the [mockup gallery](mockup-gallery.html).

## Objective
Make frequent modeling and diagram-editing actions available where needed, without a persistent properties panel.

## Work items
- WP3.1 — Selection: visually distinguish a selected element/relationship and reveal relevant actions. Escape or a canvas click clears selection. Keep the inspector optional and dismissible; respect View and Edit modes.
- WP3.2 — Element inspector: expose relevant existing details and actions; retain access to model navigation and the underlying model editor. Use explicit “Remove from view” wording and do not imply that it deletes the model element.
- WP3.3 — Relationship inspector: show the selected relationship, its relevant existing details/actions and clear selection feedback. Provide a natural location for routing controls introduced in WP4; do not add a global style control.
- WP3.4 — Add elements: provide a searchable picker with relevant elements for the current view. Preserve existing eligibility and model/view semantics. Give clear feedback when an element is added or cannot be added.
- WP3.5 — Arrange and notifications: keep Arrange an explicit edit action; show missing eligible elements in a compact, actionable notice that can be dismissed. Do not automatically rearrange or add elements merely because a user is viewing a diagram.
- WP3.6 — C4 drill-down: retain and improve discoverability of navigating to related model elements and lower-level views, such as the selected Order Service's component diagram. Ensure new edit actions participate in the WP2 undo/redo and change-feedback experience as appropriate.

## Boundaries
Do not change C4 notation, create new global style settings or implement WP4 routing choices. Creation and transfer remain WP5. Do not prescribe model architecture or data behavior beyond the existing user-facing distinction.

## Acceptance criteria
- [ ] Selected nodes and edges show relevant actions without opening a permanent inspector by default.
- [ ] Selection can be cleared and inspector dismissed; read-only exploration stays read-only.
- [ ] Add element is discoverable, searchable and limited to eligible elements; feedback is clear.
- [ ] Removing from a view is clearly distinguished from editing/deleting the underlying model; existing model access remains usable.
- [ ] Arrange is explicit and compact missing-element notifications can be acted on or dismissed.
- [ ] Drill-down between C4 levels works; undo/redo and change status remain consistent for applicable new edit actions.

## Verification
Use a container diagram to select and inspect an element and a relationship, clear selection, add a missing element, remove it from the view, arrange, test undo/redo and navigate to a component view. Capture 06, 07 and 09 equivalents; verify 05 and 12 integration.
