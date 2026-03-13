---
estimated_steps: 4
estimated_files: 6
---

# T04: i18n keys (de.json + en.json) and mobile responsiveness polish

**Slice:** S06 — Admin Dashboard — Appointments & Calendar
**Milestone:** M001

## Description

Add all appointment-related i18n keys to `de.json` (source of truth) and `en.json`, replacing any hardcoded strings in the appointment page and form components. Verify and polish mobile responsiveness for the calendar view, day detail panel, and form dialogs. Run final build verification and i18n key count synchronization check.

Note: T01-T03 may use hardcoded strings or placeholder i18n keys during development. This task is the single pass that ensures all strings are properly internationalized and the mobile experience is polished.

## Steps

1. **Audit all hardcoded strings**: Grep through `+page.svelte`, `AppointmentForm.svelte`, and `RescheduleForm.svelte` for any German/English hardcoded display strings that should be i18n keys. Also check for date/time formatting that should respect locale.

2. **Add i18n keys to `de.json`** (source of truth): Add all appointment-related keys with German values. Expected keys include (but are not limited to):
   - `admin_nav_appointments` — "Termine" (may already exist from T01)
   - `admin_page_title_appointments` — "Termine"
   - `admin_appointments_subtitle` — "Termine verwalten und Kalender einsehen"
   - `admin_appointments_new` — "Neuer Termin"
   - `admin_appointments_empty_day` — "Keine Termine an diesem Tag"
   - `admin_appointments_status_scheduled` — "Geplant"
   - `admin_appointments_status_confirmed` — "Bestätigt"
   - `admin_appointments_status_in_progress` — "Läuft"
   - `admin_appointments_status_completed` — "Abgeschlossen"
   - `admin_appointments_status_cancelled` — "Storniert"
   - `admin_appointments_status_no_show` — "Nicht erschienen"
   - `admin_appointments_walk_in` — "Walk-in"
   - `admin_appointments_cancel_confirm` — "Termin stornieren?"
   - `admin_appointments_cancel_confirm_desc` — "Der Termin wird als storniert markiert. Diese Aktion kann nicht rückgängig gemacht werden."
   - `admin_appointments_reschedule` — "Verschieben"
   - `admin_appointments_reschedule_title` — "Termin verschieben"
   - `admin_appointments_reschedule_current` — "Aktueller Termin"
   - `admin_appointments_reschedule_new_date` — "Neues Datum"
   - `admin_appointments_reschedule_new_slot` — "Neues Zeitfenster"
   - `admin_appointments_create_title` — "Neuer Termin"
   - `admin_appointments_create_description` — "Neuen Termin für einen Kunden erstellen"
   - `admin_appointments_field_service` — "Dienstleistung"
   - `admin_appointments_field_staff` — "Mitarbeiter"
   - `admin_appointments_field_date` — "Datum"
   - `admin_appointments_field_slot` — "Zeitfenster"
   - `admin_appointments_field_customer_name` — "Kundenname"
   - `admin_appointments_field_customer_phone` — "Telefonnummer"
   - `admin_appointments_field_notes` — "Notizen"
   - `admin_appointments_no_slots` — "Keine verfügbaren Zeitfenster"
   - `admin_appointments_select_service_first` — "Bitte zuerst eine Dienstleistung wählen"
   - `admin_appointments_select_date_first` — "Bitte zuerst ein Datum wählen"
   - `admin_appointments_any_staff` — "Beliebiger Mitarbeiter"
   - Additional keys as discovered during audit

3. **Add corresponding keys to `en.json`**: Translate all new keys to English. Ensure parameter names match exactly (e.g., `{message}` stays `{message}`).

4. **Polish mobile responsiveness**: Verify and fix:
   - Calendar: ensure it fits within mobile viewport width (390px) without horizontal overflow. The calendar's `--cell-size` CSS variable may need adjustment.
   - Day detail panel: cards should stack vertically, action buttons accessible without horizontal scroll.
   - Dialogs: `sm:max-w-lg` pattern from S05. On mobile, dialogs should be full-width.
   - Slot grid: ensure slot buttons wrap properly on mobile.
   - Verify sidebar shows "Termine" in mobile sheet mode.
   Run `pnpm --filter web build` to confirm all i18n keys resolve. Verify key count: `jq 'keys | length' de.json` = `jq 'keys | length' en.json`.

## Must-Haves

- [ ] All display strings in appointment components use paraglide `m.key()` calls
- [ ] `de.json` has all new keys with correct German translations (source of truth)
- [ ] `en.json` has all new keys with correct English translations
- [ ] Key counts match: `de.json` = `en.json`
- [ ] No hardcoded display strings in appointment page or form components
- [ ] Calendar fits mobile viewport (390px) without overflow
- [ ] Day detail cards usable on mobile
- [ ] Form dialogs usable on mobile
- [ ] `pnpm --filter web build` passes

## Verification

- `pnpm --filter web build` — passes without errors (proves all i18n keys resolve)
- `jq 'keys | length' apps/web/messages/de.json` = `jq 'keys | length' apps/web/messages/en.json` (key counts match)
- `grep -rn "\"[A-Z][a-z]" apps/web/src/routes/admin/appointments/ apps/web/src/lib/components/admin/AppointmentForm.svelte apps/web/src/lib/components/admin/RescheduleForm.svelte` — no obvious hardcoded German/English strings (false positives from imports/variables are OK)
- Mobile viewport (390px width): calendar renders without horizontal scroll, day detail scrollable, dialogs usable

## Observability Impact

- Signals added/changed: None (i18n and polish only)
- How a future agent inspects this: `jq 'keys | length'` on JSON files for key count; `grep` for hardcoded strings; build output for missing key errors
- Failure state exposed: Missing i18n keys cause build failures with clear error messages pointing to the missing key

## Inputs

- `apps/web/src/routes/admin/appointments/+page.svelte` — from T01-T03 (strings to i18n-ize)
- `apps/web/src/lib/components/admin/AppointmentForm.svelte` — from T02 (strings to i18n-ize)
- `apps/web/src/lib/components/admin/RescheduleForm.svelte` — from T03 (strings to i18n-ize)
- `apps/web/messages/de.json` — existing 110+ keys to extend
- `apps/web/messages/en.json` — existing 110+ keys to extend

## Expected Output

- `apps/web/messages/de.json` — extended with ~25-30 new appointment-related keys
- `apps/web/messages/en.json` — extended with matching English translations
- `apps/web/src/routes/admin/appointments/+page.svelte` — all strings use `m.key()` calls, mobile layout verified
- `apps/web/src/lib/components/admin/AppointmentForm.svelte` — all strings use `m.key()` calls
- `apps/web/src/lib/components/admin/RescheduleForm.svelte` — all strings use `m.key()` calls
