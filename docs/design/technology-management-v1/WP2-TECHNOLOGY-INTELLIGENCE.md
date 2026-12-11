# WP2 — Technology intelligence

Read SHARED.md, WP1 and HANDOVER-WP1.md; build on the completed canonical catalogue. Add Overview, Technology radar, Usage analysis to Technologies navigation; Catalogue remains accessible. No independent data store. All metrics derived from references, not inferred descriptions or manually edited counts. Do not implement new Model Health rules here.

## Overview
![Overview](assets/technology-overview.png)
Show unique catalogue count, in-use count, unclassified radar count, deprecated-in-use count, separate element/relationship assignment totals, category distribution, most-used technologies and attention links (deprecated/retired used, unclassified, etc.). Link each statistic or list to matching filtered catalogue/usage. Unused may be planned; label neutrally. Overview has no persistent selected technology inspector. No activity history, inferred health score or invented maintenance status. Scope clearly, recompute from actual references after changes. Do not imply that advisory statistics are validation errors.

## Technology details
![Detail overview](assets/technology-detail.png)
![Direct usage](assets/technology-detail-usage.png)
![Related technologies](assets/technology-detail-related.png)
Selected technology header, tabs Overview/Usage/Related technologies (or equivalent existing workspace patterns). Inspector remains editable, but do not duplicate central usage statistics or lists there. Usage: exact owner paths or relationship source -> target, kind and assignment position, navigation to Model and Views. Related technologies: co-assigned on same owner, count distinct owners, no inferred causal dependencies or manual tech-to-tech edges. Display direct elements and relationships separately. Distinguish scoped/containing diagrams; never create a view implicitly.

## Radar
![Radar](assets/technology-radar.png)
Concentric Adopt (inner), Trial, Assess, Hold (outer) rings; four category sectors using the mapping defined in SHARED.md. One dot per canonical technology. Stable deterministic collision-aware placement; distance within ring has no meaning. Fixed dot size; usage filters optional. Unclassified list outside radar, not assigned a recommendation by default. Filters category, system, lifecycle, in-use, recommendation; system scope based on actual usage; allow unused catalogue entries globally. Selection syncs with right inspector and accessible keyboard-operable list/table. Show labels on focus/hover/selection, handle crowded radar with zoom/list alternative. Metadata editor updates recommendation and rationale/review date; lifecycle independent. No drag-to-ring required; no invented history or recommendation scores. Clear empty state. Test ring mapping, stable IDs, filters, unclassified behavior and accessibility.

## Usage analysis
![Usage matrix](assets/technology-usage.png)
Matrix rows elements, columns technologies; use a searchable technology column selector and label the visible subset and totals; group by system, filter system, element kind, category, lifecycle/recommendation, search. Cells indicate direct assignment, click navigates to exact owner/assignment. Toggle relationships to rows showing source -> target (do not infer from endpoints). Use horizontal scroll/virtualization according to current table conventions; accessible table alternative. Include list view for detailed usage. Count distinct owners; do not double-count ancestors, implied relationships or cross-system edges; if grouping cross-system relationships into both scopes explain non-additive totals. Global totals remain distinct. Show empty states. Co-occurrence counts from direct assignments only.

## Consolidation
![Merge confirmation](assets/technology-merge.png)
Explicit merge sources into chosen canonical target, same workspace only. Preview number of source assignments, distinct affected owners, duplicate assignments to remove, final target assignment count, source entries removed, and metadata conflicts. Keep target metadata unless user explicitly resolves conflicts; preserve source names as aliases only when safe/approved. Atomically redirect IDs, preserve earliest position when target already present, remove duplicates and reindex where relevant. Authorization on all affected records; handle concurrent changes via existing conventions. Delete merged source only after safe redirect or retain redirect/tombstone per actual model. No silent semantic auto-merge. Referenced deletion remains blocked except explicit safe replacement/merge. Test rollback, order, cross-scope denial, usage and UI invalidation.

## Acceptance
Overview statistics reconcile to catalogue; all filters and drilldowns function. Radar ring/category mapping correct and stable, editable recommendations propagate, unclassified not plotted. Usage matrix/list and co-occurrence derive actual owners with navigation. Merge atomic, preserves order and metadata policy, no dangling IDs. Existing catalogue/editor/Views/MCP regressions pass. Verify UI against images and document HANDOVER-WP2.md. No radar history, automated discovery, version tracking, end-of-support or enforcement policy in scope.
