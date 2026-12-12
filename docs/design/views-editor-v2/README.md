# views-editor-v2

## Goal

Make askRuedi's Views Editor a clean, canvas-first workspace for architects. Separate exploration from editing, make common actions discoverable, and use screen space efficiently. This initiative specifies UI and UX only; it does not prescribe architecture, storage, data formats beyond the requested import/export formats, libraries or implementation techniques.

## Start here

1. Start one implementation agent with [AGENT-PROMPT.md](AGENT-PROMPT.md).
2. Read [SHARED.md](SHARED.md) and all five WP specifications. Open [mockup-gallery.html](mockup-gallery.html) or inspect the 16 screen PNGs and connection-point SVG in `assets/mockups/`. Original screenshots are in `assets/current/`.
3. Execute WP1–WP5 sequentially in the same session, without intermediate approval gates. The five WPs are organizational checkpoints, not separate agent assignments.
4. After each WP, the implementing agent creates `HANDOVER-WP<n>.md` with actual results, verification, deviations and remaining work. Use these checkpoints to recover from context compaction or session interruption. No handovers are included in the initial design package.
5. WP5 includes the final cross-WP UX review. Report the overall outcome only after executing all feasible work and verification.

## Work packages and dependencies

| WP | Specification | Depends on | Outcome |
|---|---|---|---|
| 1 | [Canvas and navigation](WP1-CANVAS-NAVIGATION.md) | Existing app | Canvas-first shell and view library |
| 2 | [View and Edit modes](WP2-VIEW-EDIT-MODES.md) | WP1 | Explicit modes, history and view settings |
| 3 | [Contextual editing](WP3-CONTEXTUAL-EDITING.md) | WP1–2 | Selection, inspector, add/arrange and drill-down |
| 4 | [Relationship routing](WP4-RELATIONSHIP-ROUTING.md) | WP1–3 | Fixed C4 style, local routing, default arc jumps, multiple connection points |
| 5 | [Creation and transfer](WP5-CREATION-TRANSFER.md) | WP1–4 | Creation, per-diagram import/export, integrated review |

## File ownership

- Design inputs: README.md, SHARED.md, WP specifications, AGENT-PROMPT.md, mockups and original screenshots.
- Implementation outputs: HANDOVER-WP1.md through HANDOVER-WP5.md, created by the implementing agent at the end of each WP as persistent checkpoints.

## Design authority

SHARED.md and the individual WP files are the actionable UX requirements. Mockups are visual references, including controls belonging to later WPs; do not implement those early solely because they appear on a screen. The [UI-UX-handoff.md](UI-UX-handoff.md) is a condensed design overview retained for continuity, not a second normative specification. SHARED.md and the WP specifications take precedence over simplified or illustrative mockup content (including sample routes and relationship labels). Example diagram content and exact positioning are illustrative. If a reference is ambiguous, preserve the explicit user-facing requirements and existing functionality; document material visual or interaction deviations.

## Non-negotiable requirements

- View mode by default; no permanent property editor.
- Dedicated view settings; optional contextual inspector.
- Undo and redo; clear edit feedback.
- Fixed C4 default appearance; no global line-style setting. Arc-shaped line jumps on crossings by default, with no global toggle.
- 16 perimeter connection points on rectangular nodes, matching verified draw.io defaults; comparable draw.io distributions for other existing shapes where applicable. Contextual markers in Edit mode only; manually chosen attachments remain stable.
- Per-diagram JSON import and JSON, SVG, PNG export.
- No unrelated features or technical redesign requested.

## Final delivery

All WP acceptance checks must be satisfied or exceptions explicitly reported. Provide screenshots covering the 16 design states plus the connection-point and arc-jump details, a summary of user-facing validation, and any known gaps. Do not claim checks were performed unless they were actually performed.
