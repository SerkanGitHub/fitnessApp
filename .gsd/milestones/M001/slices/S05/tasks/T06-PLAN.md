---
estimated_steps: 5
estimated_files: 8
---

# T06: Responsive polish, empty states, and final integration verification

**Slice:** S05 — Admin Dashboard — Services & Staff
**Milestone:** M001

## Description

Final polish task: ensure the entire admin dashboard works correctly on mobile viewports, add empty state UI for all list pages, fix styling inconsistencies, verify the full end-to-end workflow, and confirm all i18n keys are synchronized. This task turns the functional admin into a polished, premium experience matching R021.

## Steps

1. **Verify and fix mobile sidebar behavior** — Test at mobile viewport (≤768px): sidebar should render as a Sheet (overlay) triggered by a hamburger button. Verify the `SidebarTrigger` works, sheet opens/closes, navigation items are tappable, and the main content area is not obscured. Fix any responsive layout issues (padding, overflow, touch targets).

2. **Add empty state components** — For each list page (services, staff, holidays), add an empty state that renders when the list is empty: a centered icon, descriptive text, and a CTA button to create the first item. Use consistent styling across all empty states. Consider extracting a shared `EmptyState.svelte` component if the pattern is identical.

3. **Review and fix styling consistency** — Audit all admin pages for: consistent heading sizes, consistent card/section spacing, consistent button sizes and positions, consistent badge usage for inactive items, proper dark mode support (the theme has dark sidebar variables). Ensure price formatting is consistent (EUR with comma for German locale). Ensure duration format is consistent.

4. **Full end-to-end walkthrough and fixes** — Exercise the complete workflow: create a new service → create a new staff member → navigate to staff detail → assign the new service as a capability → add shifts for the staff member → navigate to hours → modify studio hours → add a holiday → verify all data persists on page reload. Fix any issues found during the walkthrough.

5. **Build verification and i18n sync** — Run `pnpm --filter web build` and fix any type errors. Verify `de.json` and `en.json` have identical key sets. Add any missing i18n keys. Verify no hardcoded German or English strings remain in component files.

## Must-Haves

- [ ] Mobile sidebar works as sheet overlay with hamburger trigger
- [ ] All list pages have empty state UI when no data exists
- [ ] Consistent styling across all admin pages
- [ ] Deactivated entities visually distinct on all pages
- [ ] `pnpm --filter web build` passes cleanly
- [ ] Full CRUD workflow works end-to-end (create → assign → configure → persist)
- [ ] `de.json` and `en.json` have identical key sets
- [ ] No hardcoded display strings in Svelte components

## Verification

- `pnpm --filter web build` passes without errors
- Mobile viewport: sidebar opens as sheet, all pages usable
- Delete all services via API, refresh services page — empty state appears
- Full workflow: service → staff → capability → shifts → hours → holiday — all persist
- `jq 'keys | length' apps/web/messages/de.json` equals `jq 'keys | length' apps/web/messages/en.json`

## Observability Impact

- Signals added/changed: None new — this task polishes existing signals.
- How a future agent inspects this: Build passes, empty states render, mobile viewport works. Key sync verifiable via jq command.
- Failure state exposed: Build errors clearly indicate which file/type is broken.

## Inputs

- All files created in T01-T05
- `apps/web/messages/de.json` and `en.json` — for i18n sync verification
- Seed data from PostgreSQL — for end-to-end walkthrough

## Expected Output

- Various component files updated with responsive fixes and empty states
- Possible new `apps/web/src/lib/components/admin/EmptyState.svelte` — shared empty state component
- `apps/web/messages/de.json` — finalized with all admin i18n keys
- `apps/web/messages/en.json` — finalized, synchronized with `de.json`
- Clean build output from `pnpm --filter web build`
