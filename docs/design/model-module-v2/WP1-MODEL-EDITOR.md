# WP1 — Model editor

Read [SHARED.md](SHARED.md) before starting. This is the foundation package; no dependency on WP2 or WP3. Implement the contextual architecture editor, including the containment tree (left sidebar), four tabs, shared tables and inspectors, CRUD, structural integrity and cross-navigation. The tree belongs here even though WP2 is named Model explorer. Do not implement the global inventories or health dashboard yet. Use the existing landing behavior or a neutral root prompt until WP2; do not create dead navigation links.

## Visual references

![model-editor](assets/model-editor.png)
![model-relationships](assets/model-relationships.png)
![model-views](assets/model-views.png)
![model-overview](assets/model-overview.png)
![current-view-1](assets/current-view-1.png)
![current-view-2](assets/current-view-2.png)

## 1. Mission

Implement a structured C4 architecture Model editor alongside the existing Views editor. Model is the canonical workspace for architecture elements, containment and relationships; Views is the workspace for diagram composition, visibility and layout. Do not build a second permanent graph canvas. The experience should resemble a lightweight architecture IDE, consistent with the existing askRuedi UI.

## 5. Explorer (left)

- Implement the containment tree and root model landing state now. WP2 adds All elements and All relationships shortcuts; WP3 adds Model health. Do not expose nonfunctional shortcuts.
- Display people and software systems, with external entities visually distinguished (separate sections or badges consistent with existing conventions).
- Expand software systems into containers, containers into components. People and components are leaves unless the actual schema supports otherwise. Groups such as Backend remain metadata, not extra C4 containment levels.
- Filter by name, retaining ancestor paths to matching descendants; show empty results and clear filter. Preserve expansion and selection when data refreshes.
- Context-sensitive create action: root person/system; system container; container component. Context menu: open, add child (if valid), move (if valid), open in Views, delete; duplicate only if semantics are defined (otherwise defer).
- Selection of a tree node establishes the workspace scope. Selecting a row in the center updates the inspector without changing that scope. Double-click or explicit Open navigates into the row's scope. Highlight the active scope and inspected element distinctly. Keep both synchronized when navigating via deep links.

## 6. Central workspace

Header: breadcrumb, icon, name, C4 kind, description, relevant counts, Open in Views action where applicable. Default tab Elements for scopes with children; Relationships or Overview for leaves. Tabs: Elements, Relationships, Views, Overview; hide inapplicable tabs. No placeholder tabs or fake counts.

| Scope | Default content |
|---|---|
| Person | Related systems / relationships |
| Software system | Direct containers |
| Container | Direct components |
| Component | Details and relationships |

Elements table: name, C4 kind/subtype as appropriate, technology, relationship count, optional parent for global list. Contextual Add person/system/container/component. Search and filter by kind; sortable name and technology where supported. Row click inspects; explicit open action drills down. Show useful empty state with contextual create action. Use pagination/virtualization only if warranted by existing data scale; preserve filter and scroll state when possible.

Relationships tab: list relationships incident to the selected element, optionally toggle inclusion of descendants for a system/container. Clearly label scope; avoid double counting internal edges. Views tab: list existing diagrams containing the element and diagrams scoped to it; distinguish the two if necessary. Overview: read-only summary with edit via inspector.

### 6.1 Relationships tab — detailed interaction

Use `assets/model-relationships.png`. Keep the system header and explorer scope unchanged. Default to direct relationships incident to the scope; offer an Include descendants checkbox for systems/containers. When enabled, include each distinct relationship with at least one endpoint in the expanded scope, counting internal edges once. Display the current scope explicitly. Direction filters are relative to the scope (incoming, outgoing, internal where relevant); global inventory instead supports endpoint filters. Search endpoints and descriptions; combine search and filters. Show source, arrow, target, description and technology. Use qualified paths or secondary labels to disambiguate duplicate names. Clicking a row opens the relationship inspector, not an element inspector. Endpoint links navigate to their element scope; endpoint edits are permitted only if the domain supports them. Add relationship preselects the current scope where valid, or an explicitly inspected element when launched from its inspector. Never infer or silently create relationships. Derived edges, if supported, are read-only with provenance. Empty state: explain whether there are no relationships or filters exclude results. On delete, clear stale selection and refresh both endpoint inventories and affected views.

### 6.2 Views tab — detailed interaction

Use `assets/model-views.png`. Group diagrams into **Scoped to this element** and **Other views containing this element**; a view that qualifies for both appears once in the first group. Use actual persisted view scope and membership, not name matching. Show name, kind, scope or membership context, and an Open action. Thumbnails are optional: reuse existing diagram preview rendering if available; otherwise use a consistent view-kind icon, not invented diagram content. Thumbnail clicks and Open actions navigate to the existing Views editor, focusing the element if present. The right inspector remains on the scoped model element; do not edit diagram properties here. Search and filter by view kind. Create view launches the existing creation flow with scope preselected if valid; hide the action if unsupported or unauthorized. Surface missing eligible element counts only when supplied by existing view validation; intentional omissions are not errors. If no views exist, display an empty state and available creation action. Basic list and navigation are P0; thumbnails and enhanced diagnostics may be deferred to P1.

### 6.3 Overview tab — detailed interaction

Use `assets/model-overview.png`. Present a read-only summary of the scoped element, derived from the same model query as the other tabs. For systems, show direct container count, scoped view count and additional containing view count (deduplicated); for containers substitute direct component count; for leaves omit inapplicable metrics. Show canonical properties and optional supported metadata. Keep editing exclusively in the right inspector; Edit in inspector focuses the relevant control. An optional breakdown groups direct children by existing subtype, using actual counts and an explicit unknown category where needed; hide when not meaningful. Do not introduce stored analytics fields. The basic property summary is P0; visual breakdown is P1. All counts update after successful mutations. If selection changes from a child row to Overview or Views, reset the inspector to the scope unless doing so would discard unsaved changes; apply the existing unsaved-change protection first. Preserve workspace scope across all tab changes; remember tab/filter state where appropriate and supported by routing conventions.

## 7. Inspector (right)

Reuse the existing Views property editor where possible, with mode-specific actions. Fields supported by actual schema: name, description, type/subtype, technology, parent, group, external status where applicable. Keep C4 kind distinct from subtype (e.g. Container vs Service). Show incoming/outgoing relationships, children where relevant, and used-in-views links. Provide an explicit Save button consistent with existing UI; disable when unchanged or invalid, indicate pending/error state, and preserve edits on failed saves. Warn before switching selection or routes with unsaved changes (or use existing equivalent). Do not duplicate editable forms in the workspace.

Parent changes: offer only valid destinations; prevent invalid containment and cycles; use existing move operation or transactional equivalent. Preserve stable IDs and relationships. Explain effects on view scope and membership before applying if affected.

Delete from model is distinct from Remove from view. Show an impact confirmation with affected descendants, relationships and view memberships, according to actual backend deletion semantics. Never silently cascade. If deletion is blocked, explain why. On successful deletion, clear stale selection and refresh affected data. Preserve existing permissions.

## 8. Relationships as first-class entities

Shared relationship table columns: source (qualified path when ambiguous), direction, target, description, technology, optional origin (explicit/derived if supported). Provide contextual incoming/outgoing and technology filters; global endpoint filtering is WP2. Selecting a relationship opens its inspector. Create/edit form: source, target, description, technology; preselect source when launched from an element, permit direction reversal only if valid. Use searchable endpoint selectors showing C4 kind and qualified path. Validate endpoints, permissions, duplicates and self-links according to existing domain rules. Do not impose new restrictions arbitrarily. Support deletion with impact confirmation when appropriate. If implied relationships exist, distinguish them and link to their defining relationships; do not edit them as explicit edges. Use existing inference logic, not a second implementation.

## 10. Example workflow

1. Expand Online Shop in explorer. Workspace shows its containers.
2. Select Order Service row. Inspector displays its properties and relationships; workspace remains scoped to Online Shop.
3. Edit technology and save. Verify same entity updates in existing container view without changing layout.
4. Add a relationship from Order Service to Audit Log, with description and JDBC technology. Verify it appears in both endpoints and the relevant diagram when applicable under existing view rules.
5. Open Order Service in Views, then return via Open in Model. Selection and ancestry are restored.
6. Create a new container. It appears in the model inventory; existing Views behavior determines whether a missing-element suggestion is shown.

## Structural integrity (required now)

Enforce existing containment, cycle, endpoint, authorization and mutation integrity rules independently of any health UI. Reuse domain/backend validation; UI checks are not the sole enforcement. Expose reusable validation results where available, without adding speculative rules.

## Acceptance criteria

- [ ] Model route renders real persisted workspace data; no example values in production UI.
- [ ] Explorer correctly renders C4 containment, expands/collapses, filters with ancestor context, and supports keyboard navigation.
- [ ] System/container selection shows correct direct children; row selection updates inspector without unexpectedly changing scope.
- [ ] Valid element creation, editing, moving and deletion persist across reload; invalid operations fail visibly without corrupting data.
- [ ] Unsaved changes are protected; failed mutations preserve user input and expose errors.
- [ ] Relationship creation, editing, deletion and filtering operate on canonical IDs; both endpoints reflect changes.
- [ ] Delete confirmation accurately reflects backend impact; Remove from view does not delete model entities.
- [ ] Opening Model from Views and vice versa focuses the correct entity; missing/deleted IDs are handled gracefully.
- [ ] Editing a model element updates all applicable views while preserving diagram positions and existing membership rules.
- [ ] Existing Views, MCP operations and authorization continue to work; workspace boundaries are respected.
- [ ] Loading, empty, error and narrow-screen states are usable; no inaccessible icon-only controls.
- [ ] Relationships tab supports direct/descendant scope, endpoint search, filters and relationship selection; no duplicate internal edges.
- [ ] Views tab separates scoped and containing diagrams without duplication; opens the correct existing diagram and handles empty results.
- [ ] Overview displays live scoped counts and properties; tab changes preserve scope and protect unsaved edits.
- [ ] Automated tests cover domain validation, navigation, mutations and view regression using repository test conventions.
- [ ] WP2 can reuse scoped tables, selectors, inspectors, mutation flows and navigation without duplicating model state.

## Handover to WP2

Document the shared table/inspector interfaces, scope versus selection state, root navigation extension point, endpoint selectors, mutation invalidation and test commands.
