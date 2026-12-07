# WP3 — Model health

Read [SHARED.md](SHARED.md) and the WP1/WP2 handovers. Requires the contextual editor and global inventories. Deliver the dedicated global Model health workspace now (the original v3 P1 label is a sequencing label, not a reason to defer this package). Reuse existing integrity rules; add applicable advisory validation through a shared service. No automatic remediation or speculative metadata schema changes.

## Visual reference

![model-health](assets/model-health.png)

### 11.3 Model health 

Use `assets/model-health.png`. Add Model health as a global explorer shortcut directly below All relationships; it opens a workspace-wide validation inventory, not a fifth contextual tab. Basic structural integrity was delivered in WP1 and remains independent of this workspace. In WP3, show the shortcut consistently throughout Model, including all contextual tabs. The optional sidebar count represents current warnings; use an accessible label and do not show stale counts as current.

Aggregate existing validation findings rather than implementing competing rules. Reuse backend/domain and view eligibility validation; if optional quality checks are absent, add them through a single reusable validation service consistent with existing architecture, not ad hoc UI checks. Separate blocking invariants from advisory rules. Suggested rule catalog (enable only when applicable to the actual domain):

| Rule | Severity | Resolution |
|---|---|---|
| Invalid C4 containment or cycle | Error | Inspect affected element and correct parent |
| Dangling relationship endpoint | Error | Inspect relationship and repair through supported operation |
| Missing element description | Warning | Open element inspector |
| Missing relationship description | Warning | Open relationship inspector |
| Missing applicable container technology | Warning | Open element inspector |
| Eligible element missing from view | Warning, advisory | Open affected view; review intended scope |
| Unconnected element | Suggestion | Review dependencies |
| Missing optional component view | Suggestion | Review documentation needs |
| Missing ownership | Suggestion | Edit supported ownership metadata |

Intentional view omissions are valid; respect existing dismissals or exclusions if persisted, and never force inclusion or treat it as structural corruption. Missing ownership or technology is not an invariant unless the actual domain requires it. Do not create ownership fields solely for this check.

**Workspace:** show current error/warning/suggestion counts and number of checked elements from the same validation result. Display severity, rule, affected entity and relevant scope/view; allow search, severity and rule filters with clear/reset and empty states. Sort errors before warnings before suggestions, with stable ordering. Recheck model invokes the existing validation mechanism or refreshes the shared query; show pending/error states and last successful check if available. Do not display a clean bill of health when validation failed or is unavailable. Counts describe the full validation result, not the filtered table; label filtered result count separately.

**Inspector:** selection opens a read-only finding detail with severity, rule explanation, affected entity and optional view/relationship links, and contextual resolution action. Use existing Open in Model / Open in Views navigation. Do not silently repair, delete or create model content. If a finding becomes resolved after a successful edit or recheck, remove it, update counts and clear its selection gracefully. If the target has been deleted, show a stale finding state and recheck. Guard navigation when another inspector has unsaved changes. No new persistent suppression mechanism unless explicitly supported by the existing product.

**Refresh and security:** recompute or invalidate findings after successful relevant model/view mutations and MCP-originated updates through existing cache mechanisms. Validate only the authorized workspace and do not leak hidden entities through counts or findings. No real-time guarantee unless already supported. Use stable rule/entity/view identifiers for deduplication and selection, not display text. Distinguish loading, unavailable, no findings and filtered-empty states.

## Acceptance criteria

- [ ] Shortcut appears consistently in the explorer, with an accurate optional warning count.
- [ ] Severity totals, filters and detail selection derive from real, deduplicated validation results.
- [ ] Recheck, loading, failure, no-findings and filtered-empty states behave correctly; a failed check is not reported as healthy.
- [ ] Finding actions navigate to the correct element, relationship or view; no automatic destructive remediation.
- [ ] Successful fixes refresh findings and counts; intentional view omissions are not structural errors.
- [ ] Tests cover advisory vs blocking rules, stale selections, refresh after relevant mutations and workspace authorization.
- [ ] Existing model mutation integrity rules remain enforced independently of health availability.
- [ ] Run regression tests for WP1 and WP2 integration and Views/MCP behavior.

## Final handover

Document enabled and deferred rules, severity rationale, refresh strategy, rule provenance, authorization and test coverage.
