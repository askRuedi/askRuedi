# WP2 — Model explorer (global inventories)

Read [SHARED.md](SHARED.md) and WP1 handover. Requires a working contextual Model editor. Extend the existing left containment sidebar with two global root shortcuts; do not rebuild the tree, inspectors or mutation layer. All elements and All relationships are workspace-wide pages, not contextual tabs. Model health is WP3; hide that shortcut until functional. Global inventory requirements are mandatory in this package. Bulk editing and advanced analysis remain optional backlog.

## Visual references

![model-all-elements](assets/model-all-elements.png)
![model-all-relationships](assets/model-all-relationships.png)

### 11.1 All elements 

Use `assets/model-all-elements.png`. A root shortcut opens a workspace-wide inventory, not a system scope. Do not display contextual tabs. List people, software systems, containers and components, with separate C4 kind and subtype, parent/qualified path, technology and external status as applicable. Search names, descriptions and qualified paths; filter by kind, parent, external status and technology where supported. Combine filters, show matching and total counts, and support clearing them. Row selection opens the shared element inspector while preserving the global scope; explicit Open navigates to the element's contextual workspace. Add element opens a kind selector and valid parent selector; use the same creation flow and validation as the explorer. Reuse the scoped table implementation rather than building a second inventory. Bulk editing remains P1.

### 11.2 All relationships 

Use `assets/model-all-relationships.png`. The global shortcut shows all distinct canonical relationships in the current workspace, including cross-system edges. Reuse the contextual relationship table and inspector; replace scope-relative direction and descendant controls with source and target filters (searchable, qualified paths) and technology filtering. Show description, direction and provenance if supported. Search both endpoints and descriptions. Derived relationships, if available, must be distinguishable and read-only; default to explicit relationships and offer a filter for derived edges. No synthetic or inferred records created by this UI. Add relationship starts without a preselected source unless launched from an explicit element context. Endpoint navigation, mutation, deletion and permissions follow WP1 relationship interaction and inspector contracts. Preserve global filters on return where routing supports it.

## Shared behavior

Reuse WP1 scope/selection distinction, unsaved-change protection, canonical IDs, endpoint selectors, permission checks, mutation refresh and delete impact confirmation. Search is inventory-local unless existing global search integration supports more. Opening a row navigates to WP1 contextual editor; clicking a row inspects it in place. Test refresh, back navigation, empty/loading/error states, keyboard access and cross-workspace authorization.

## Acceptance criteria

- [ ] All elements includes every authorized C4 kind; combined filters, qualified paths and counts reflect actual data.
- [ ] Global row selection preserves scope; explicit Open drills into the element; creation requires a valid kind and parent.
- [ ] All relationships includes cross-system edges without duplicates; endpoint and technology filters work together; selected relationship opens the canonical inspector.
- [ ] Global shortcuts have no misleading contextual tabs; back navigation and selection restoration follow existing routing conventions.
- [ ] Structural integrity is enforced even when Model health is not implemented.
- [ ] Existing contextual tabs and Views remain functional; shared components are reused.

## Handover to WP3

Document global routes, entity/relationship navigation, filters, shared query invalidation and any remaining validation integration gaps.
