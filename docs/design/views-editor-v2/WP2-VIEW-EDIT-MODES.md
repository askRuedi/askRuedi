# WP2 — View and Edit modes, undo/redo and settings

**Depends on:** WP1  
**Next:** WP3 — Contextual editing

Read [SHARED.md](SHARED.md) first. This specification is limited to UI/UX.

## Visual references
- [04-view](assets/mockups/04-view.png)
- [05-edit](assets/mockups/05-edit.png)
- [06-node](assets/mockups/06-node.png)
- [07-edge](assets/mockups/07-edge.png)
- [10-settings](assets/mockups/10-settings.png)
- [14-history](assets/mockups/14-history.png)

See also the [mockup gallery](mockup-gallery.html).

## Objective
Make viewing safe and editing explicit. Replace the always-visible view form with dedicated settings and provide predictable undo/redo and change feedback.

## Work items
- WP2.1 — Default View mode: opening a diagram is read-only exploration. Support search, selection, pan, zoom and read-only details; prevent node/endpoint dragging or other accidental mutations. Explicitly opened and confirmed view settings remain available; confirmed import is a deliberate exception introduced in WP5.
- WP2.2 — Edit transition: explicit Edit and Done actions; display the active mode clearly. Reveal edit controls only while editing. Show meaningful change status and handle leaving editing without silent loss.
- WP2.3 — History: adjacent Undo/Redo controls, accessible labels, tooltips, disabled states and standard platform-appropriate shortcuts. Verify available changes can be undone and redone. Do not trigger canvas history when the user is editing text. Later WP edit actions must honor this contract.
- WP2.4 — View settings: dedicated dialog opened deliberately, containing view name and description, with clear Apply/Cancel (save/cancel). Opening the dialog alone changes nothing. View deletion must remain deliberate and clearly distinguished from changing metadata; preserve existing availability and confirmation behavior. Settings are not a permanent panel.
- WP2.5 — Mode-safe details: establish the read-only versus editable distinction for selection details; keep the inspector independently dismissible. WP3 completes the contextual editing workflow.

## Boundaries
Do not redesign element/relationship editing workflows (WP3), line routing (WP4), or diagram transfer (WP5). No technical decision about persistence, history representation or save implementation is prescribed.

## Acceptance criteria
- [ ] All four C4 levels open in View mode by default; reading, selection and navigation work without changing the diagram.
- [ ] Edit and Done are visible and unambiguous; edits are not silently lost when exiting or navigating away.
- [ ] Undo/Redo display correct available/disabled states and work via controls and keyboard for currently supported edit actions.
- [ ] View name/description can be changed through the dedicated settings dialog; cancel leaves them unchanged.
- [ ] Closing settings or selection details does not unnecessarily change the other UI state.
- [ ] Existing view-management functionality remains reachable and the canvas remains dominant.

## Verification
Test opening and switching views, attempted mutation in View mode, edit entry/exit, change feedback, history including disabled states, keyboard interaction in text inputs, settings save/cancel, and deliberate view deletion access. Capture screens corresponding to 04, 05, 10 and 14; check 06/07 for mode consistency.
