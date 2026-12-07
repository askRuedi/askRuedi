## Shared implementation contract

Before coding, inspect the repository, existing Model and Views routes, shared UI components, data schema, API/mutation layer, validation, authorization, MCP integration and tests. Identify reusable components and actual domain constraints. Implement the assigned work package end to end, including tests; do not stop at static mockups. Preserve existing Views behavior, URLs where possible, persistence and permissions. Do not introduce a parallel model store or speculative schema changes. Follow existing framework, styling, naming and state-management conventions. If a proposed feature conflicts with the actual model, adapt it to the existing domain and document the deviation. Do not silently invent data or expose unsupported actions. The work-package scope overrides the original P0/P1 labels; optional enhancements remain backlog unless explicitly assigned.

## 4. Layout and visual language

Reuse the application header (workspace selector, global search, MCP/admin controls), Model/Views navigation rail, typography, spacing, borders, icons and existing property inspector. Use current design tokens rather than hardcoded mockup colors. Keep green primary save/create actions and existing C4 color semantics. Desktop: three panes, approximately 295 px explorer, flexible workspace, 380 px inspector, adjusted to existing shell dimensions. Independent scrolling; sticky workspace controls and table headers where appropriate. On narrow screens, allow the explorer and inspector to collapse or become drawers; do not force three fixed columns into a narrow viewport. Preserve keyboard navigation, accessible names, visible focus, and contrast; do not rely on color alone.

## 9. Shared model and navigation contract

- Model and Views use the same persisted element and relationship IDs and mutation mechanisms. Renames, description and technology changes propagate to applicable views; layout, viewport, visibility and diagram membership remain view-local.
- Existing Views → Open in Model: navigate to exact element, expand ancestors, reveal selection and inspector. Model → Open in Views: show available containing/scoped views, then open chosen diagram and focus element if present. If no view exists, show an honest empty state; optionally link to existing create-view workflow.
- Use existing router conventions for deep links, browser back/forward, refresh and workspace boundaries. Do not invent public URL contracts before inspecting the code.
- New model elements should not automatically appear in every view; preserve the existing missing-element suggestion behavior and explicit inclusion semantics.
- Preserve existing MCP read/write paths and authorization; refresh/invalidate using existing mechanisms after changes, including externally originated updates where supported. Do not claim real-time synchronization unless implemented. Handle stale or deleted selections and conflicts using existing concurrency mechanisms.

## 14. Final implementation report

Report files changed, actual architecture/data contracts reused, implemented features, tests executed and results, any migrations or compatibility concerns, and deviations or remaining backlog. Do not report tests as passing unless executed. The screenshots are visual guidance, not proof of existing backend features; illustrative counts, sample relationship totals and component names must be replaced by live data.

## Session handover

Start from the committed result of the preceding package (if any). Read its handover before changing shared contracts. Keep changes within this package; if a prerequisite is missing, document it and make only the smallest necessary compatible fix. At completion, record commit reference (if available), changed files, reusable components and interfaces, navigation and query/mutation contracts, validation and authorization behavior, tests and remaining issues in `HANDOVER-WP#.md` (replace # with the package number). Do not commit or push unless authorized by the repository workflow. Use a fresh agent session for the next package.
