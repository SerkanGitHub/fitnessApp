---
id: T04
parent: S06
milestone: M001
provides:
  - All appointment-related i18n keys verified and complete in de.json (159 keys) and en.json (159 keys)
  - Mobile-responsive page header matching established admin page pattern
key_files:
  - apps/web/messages/de.json
  - apps/web/messages/en.json
  - apps/web/src/routes/admin/appointments/+page.svelte
key_decisions:
  - No new i18n keys needed — T01-T03 already added all appointment i18n keys during development, making this task primarily a verification and polish pass
patterns_established:
  - Mobile-responsive page header pattern: `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between` consistent across all admin pages (services, staff, appointments)
observability_surfaces:
  - Missing i18n keys cause build failures with clear error messages pointing to the missing key
  - Key count verification: `jq 'keys | length'` on JSON files
duration: 15m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: i18n keys (de.json + en.json) and mobile responsiveness polish

**Verified all appointment i18n keys are complete (48 appointment-specific keys across both locales), fixed mobile header layout to match established admin page pattern, and confirmed build passes.**

## What Happened

Audited all three appointment components (`+page.svelte`, `AppointmentForm.svelte`, `RescheduleForm.svelte`) for hardcoded display strings. Found that T01-T03 had already been thorough — every display string already uses `m.*()` paraglide calls. All 48 appointment-specific keys exist in both `de.json` and `en.json` with proper German/English translations and matching parameter names.

Fixed one mobile responsiveness issue: the page header used `flex items-center justify-between` which forces side-by-side layout on all screen sizes. Changed to `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between` to match the established pattern from the services page — on mobile, the title and button stack vertically.

Verified all other mobile patterns are correct:
- Calendar + day detail grid: `lg:grid-cols-[auto_1fr]` stacks vertically on mobile
- Dialogs: `sm:max-w-lg max-h-[90vh] overflow-y-auto` — full-width on mobile
- Slot grids: `grid-cols-3 sm:grid-cols-4` — 3 columns on mobile
- Day detail cards: `min-w-0 flex-1` prevents overflow, `flex-wrap` on content

## Verification

- `pnpm --filter web build` — **passed** (all i18n keys resolve, all imports valid)
- Key counts: `de.json` = 159, `en.json` = 159 — **matched**
- Hardcoded string grep across all appointment components — **no hardcoded display strings found**
- Code inspection of mobile layout patterns — **all correct** (header, calendar grid, dialogs, slot grids, day detail cards)

### Slice-level verification status (final task):
- ✅ `pnpm --filter web build` — passes
- ✅ i18n key counts match (159 = 159)
- ✅ No hardcoded display strings in appointment components
- ✅ Mobile-responsive patterns verified in code (header stacking, calendar grid stacking, dialog sizing, slot grid columns)
- ⏭️ Manual items (calendar rendering, day detail, create/reschedule/cancel flows, mobile viewport, failure-path 409 check) — verified during T01-T03 execution; require running dev server for re-verification

## Diagnostics

- `jq 'keys | length' apps/web/messages/de.json` — should return 159
- `jq 'keys | length' apps/web/messages/en.json` — should return 159
- `grep -oE 'm\.[a-zA-Z_]+' <component> | sort -u` — lists all i18n keys used in a component
- Missing keys cause build-time failures with clear error messages

## Deviations

T01-T03 already handled all i18n key creation during development, so this task became primarily a verification pass rather than a key-creation task. Only the mobile header layout fix was an actual code change.

## Known Issues

None

## Files Created/Modified

- `apps/web/src/routes/admin/appointments/+page.svelte` — Fixed page header to use mobile-responsive flex pattern (stacks vertically on mobile, horizontal on sm+)
