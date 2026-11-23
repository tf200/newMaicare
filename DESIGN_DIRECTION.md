# MaiCare design direction

Agreed on 2026-11-22. **Being implemented** (see the progress list under the implementation plan). [STANDARDS.md §8](STANDARDS.md#8-design-system) already states the new rules; pages not yet updated still show the older style.

Visual reference: the comparison page "MaiCare Look Refresh" (private artifact, https://claude.ai/artifact/PUy3jcqXRd5REXQC1aVUxZ). It shows the clients page at 1366 × 768 in today's look and the refined one.

## Goal

The app should look more professional and work better on 14-inch laptops (about 1280–1536 px wide, 700–800 px tall). Today, on the clients page at that size, the list starts at the bottom of the screen and one or two rows are visible.

This is a **refinement, not a redesign**. We keep MaiCare's identity and change sizes, spacing, the number of cards, and a few text styles. A full redesign (light sidebar, a new font, flat tables) was tried and rejected because it changed the app's identity too much.

## What stays

- The **blue sidebar** with the MaiCare logo.
- The brand blue and the status colours (only toned down, see below).
- **White cards with a soft shadow** for real content: tables, forms, detail panels.
- **Stat cards as separate cards**, with their icon. They only get smaller.
- The page title with its icon.
- Pill-shaped filters (SegmentedControl) and pill status tags.
- The font: Inter (switched from Plus Jakarta Sans on 23 Nov 2026; it reads calmer in dense tables and forms).

## What changes

### 1. Fewer cards: dock the shell

| Element    | Today                                       | Refined                                                                         |
| ---------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| Sidebar    | Floating card, 12 px from the edges, 264 px | Attached to the left edge, full height, no rounded corners, **232 px**          |
| Top bar    | Floating card, 64 px, rounded               | Attached to the top, **52 px**, white with a 1 px bottom border, no card        |
| Page title | Big card with label, title and description  | **No card.** Icon, title and description on the page, with actions on the right |

Rule: **a card holds content.** A page has one or a few cards for its actual data, not a card around every block. The shell, page titles and section headings are not cards.

### 2. Smaller and tighter

| Value                     | Today                                             | Refined                                   |
| ------------------------- | ------------------------------------------------- | ----------------------------------------- |
| Sidebar nav items         | 15 px text                                        | 14 px text, 13 px for sub-items           |
| Card corners              | 24 px                                             | **16 px** (`rounded-3xl` → `rounded-2xl`) |
| Buttons and fields        | 12 px                                             | 10 px corners, 36 px tall                 |
| Page padding              | 40 px                                             | **24 px**                                 |
| Gap between page sections | 24 px                                             | **16 px**                                 |
| Stat cards                | 112 px                                            | **82 px**, smaller background icon        |
| Page title                | 30 px                                             | **22 px**                                 |
| Body text in the app      | 16 px                                             | **14 px**                                 |
| Table rows                | about 53 px                                       | **44 px**                                 |
| Table filters             | Two rows (search and location, then status pills) | **One row**                               |

### 3. Calmer text

- Table headings, form labels and card labels in **sentence case**, not uppercase with wide letter spacing. Uppercase is only for very small tags, if anywhere.
- Bold (`font-bold`) only for page and card titles. Table cells and labels use medium or semibold.
- No `font-black`.

## Quick wins (agreed, part of the same work)

1. **One button colour.** `Button` variant `secondary` uses bright cyan (`bg-secondary`), so pages show two different blues for main actions. Make `secondary` a white button with a border. Each page has one blue primary action.
2. **Calmer status colours.** Tone down the pinkish red (`#f43f5e`) and the very bright yellow (`#fbbf24`). Replace the remaining raw `rose`/`amber`/`emerald`/`cyan`/`sky`/`purple` classes with the `success`/`error`/`warning`/`info`/`neutral` tokens.
3. **Less uppercase and bold**, as in "Calmer text" above. Today there are 263 `uppercase` and 582 `font-bold`.
4. **One error banner per page.** The clients page shows two "Unable to load data" banners when the API is down. Show one per page.
5. **Numbers that line up.** `tabular-nums` in tables and stat cards; amounts and counts right-aligned in tables.
6. **Move the Support box** from the bottom of the sidebar into the account menu, so the sidebar has room on short screens.

## Later (suggested, not agreed yet)

- Sidebar starts collapsed (icons only) below about 1280 px wide.
- Two page widths: full width for lists and calendars, a centred narrow column for forms and settings. Today widths vary per page.
- Tables: sticky column headers, row hover, the whole row clickable, steady height when empty.
- Client detail pages and forms at laptop size. Not reviewed yet; they need the backend running.
- The admin dashboard is out of scope; it has its own plan in `DASHBOARD.md`.

## Implementation plan

Two stages. **Stage 1** changes the shared parts, so every page gets most of the new look at once. **Stage 2** goes page by page, because some pages need only small fixes and others need a real rework.

### Before we start

- **Run the backend locally with sample data** (`maicare_go`: `make db-local`, which migrates and runs `seed-local`). Detail pages, forms and the calendar cannot be judged without real records. Never use production.
- Take a **"before" screenshot** of every page at 1366 × 768, so each change can be compared.

### Stage 1: shared parts (in this order, one commit each)

1. **Tokens** (`src/routes/layout.css`): calmer red and yellow, card radius, the text sizes above. Update STANDARDS.md §8 in the same commit, so later work follows the new rules.
2. **Shell:** `Sidebar.svelte`, `AppHeader.svelte`, `(app)/+layout.svelte`. Dock them, resize them, move Support to the account menu.
3. **New layout components**, because every page builds these by hand today:
   - `PageHeader`: icon, title, description, actions on the right, no card.
   - `Card` (with an optional header: title, count, actions), so card titles stop using uppercase labels.
   - `PageLayout` (optional): the two page widths, full and narrow. Decide this before Stage 2.
4. **Existing components:**
   - `Button`: secondary becomes white with a border.
   - `StatCard`: 82 px, tabular numbers.
   - `DataTable`: 44 px rows, sentence-case headings, tabular numbers, right-aligned numeric columns.
   - `InlineErrorBanner`: one per page (decide where it sits: under the page header).
   - Form fields (`Input`, `Textarea`, the Select family, the date pickers): sentence-case labels, 36 px height, 10 px corners.
   - `SegmentedControl`, `Modal`, `Sheet`, `EmptyState`: sizes only.
5. **Showcase** (`/dev/ui`): add PageHeader and Card, and check everything in light and dark mode at laptop and phone width.

After Stage 1 every page already has the docked shell, the new sizes and the new components, even before it is touched.

### Stage 2: page by page

Each page goes through the same steps:

1. Screenshot it at 1366 × 768 (light mode) with sample data.
2. Decide: **tweak** (swap in PageHeader and Card, sizes, uppercase and bold, status colours, one error banner) or **rework** (the layout itself needs to change).
3. For a rework, show a mock or a before/after first and agree on it before building.
4. Build it, check light and dark at laptop and phone width, commit that page on its own.

Page groups, in order. The first page of group A is the pilot: it sets the pattern for the rest.

| Group                     | Pages                                                                                                                                                       | Expected                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **A. List pages**         | clients (pilot), employees, in care, waiting list, registrations, intakes, contracts, organization, senders, incidents, evaluations, appointments, invoices | Tweak. They share one pattern (title, stats, filters, table). After the pilot, they can run in parallel in batches.       |
| **B. Client file**        | client detail shell and its tabs: overview sections, contracts, documents, goals, involved employees, medical, reports                                      | Likely rework. Many cards inside cards (up to 12 large-radius cards per tab). One tab at a time, starting with the shell. |
| **C. Other detail pages** | contract, employee, invoice, incident, intake, registration, organization detail                                                                            | Likely rework, one at a time. They have the most nested cards (9–17 each).                                                |
| **D. Planning**           | calendar, schedules (1,200 lines), appointments calendar view                                                                                               | Review first; possibly rework. Density matters most here.                                                                 |
| **E. Forms and wizards**  | the 35 form and modal components, create-intake wizard, new invoice page                                                                                    | Mostly inherit Stage 1. Sweep for labels, uppercase and spacing; rework the new invoice page if needed.                   |
| **F. Settings**           | user settings (1,160 lines), system settings, voice agent                                                                                                   | Tweak or rework; many cards and uppercase labels today.                                                                   |
| **G. Outside the app**    | login, 2FA, register, registration preview                                                                                                                  | Tweak, so they match.                                                                                                     |
| **Not in scope**          | admin dashboard                                                                                                                                             | Has its own plan in `DASHBOARD.md`.                                                                                       |

### Progress

- [x] Before we start: local backend with seed data; before screenshots in `.design-shots/before/` (not committed).
- [x] Stage 1.1 Tokens: calmer red (`#d9434b`) and amber (`#e3a008`), `rounded-card` 16px, `rounded-control` 10px, `text-page-title` 22px, `w-sidebar`/`h-topbar`, 14px body text; STANDARDS.md §8 updated.
- [x] Stage 1.2 Shell: sidebar docked (232px, 64px collapsed, own `bg-sidebar` colour so dark mode uses a deep blue instead of the bright brand blue), top bar docked (52px, white, bottom border), page padding 24px. The Support box was removed rather than moved: it had no link or action. Add a Support item to the account menu once there is a real link or email.
- [x] Stage 1.3 New layout components: `PageHeader` (icon, title, description, actions, optional extra line) and `Card` (optional header with title, count, description, actions; `padding="none"` for tables), both in the showcase. `PageLayout` still to decide before Stage 2.
- [x] Stage 1.4 Existing components:
  - `Button`: `secondary` is white with a border; new `size` prop (sm 32, md 36, lg 44); 10px corners. Main actions that used the cyan `secondary` now use `primary`.
  - `StatCard`: about 82px, 22px number, tabular numbers, smaller background icon.
  - `DataTable`: 44px rows, 12px cell padding, smaller header, header row border, new `numeric` column option (right-aligned).
  - Fields (`Input`, `Textarea`, Select family, date pickers): 36px by default (`md`), 10px corners, labels in normal text colour without the indent.
  - `FilterMenu`, `SegmentedControl` (32px pills), `Pagination`, `Modal`, `Sheet`, `EmptyState`, `InlineErrorBanner`: smaller and calmer.
  - Still per page (Stage 2): one error banner per page, swapping page-title cards for `PageHeader`, table cells that wrap.
- [x] Stage 1.5 Showcase: PageHeader and Card added; all sections checked in light and dark at 1366px, and at 390px (no horizontal overflow, no page errors).
- [x] Stage 2 pilot, clients page (`4f2af62`). The pattern for the other list pages:
  - `PageHeader` instead of the title card; at most one `InlineErrorBanner`, right under it.
  - Stat cards as before.
  - Table without its own title (`caption` for screen readers); one `toolbar` row with the status pills on the left, then search (`Input`) and filters on the right.
  - Cells don't wrap: one line per cell, a 28px initials avatar, extra info (like BSN) in its own column.
  - Status as `Badge` with a dot (status tones); counts in muted text with `tabular-nums`, red only when it matters.
  - Sentence case for headings, labels and values; links via `resolve()` + `localizeHref()`.
  - `PageLayout` not needed yet (full width); decide it on the first page that needs the narrow width.
- [x] Group A list pages with the same layout as clients: employees, in care, waiting list, registrations, intakes, contracts, organization, senders, incidents, invoices (one commit per page, then `bb4021e` so every table fits the card at 1366px: long cells truncate with the full text on hover).
- [x] Evaluations: option A of three mocks (tabs). One table with To do / Drafts / Submitted tabs and counts, new shared `Tabs` component.
- [x] Appointments (work approvals): tabs To review / Approved / Rejected with server counts (maicare_go `status` filter + `counts`), approve one or several at once, reject with reason, date range kept within 90 days.
- [x] Client file shell (group B start): client header (name, status, facts, key dates, Edit / New progress report / ⋯ menu) and link tabs (new `TabNav`) on every client page, instead of the client menu in the sidebar. Overview reworked: counts strip, Needs attention (next step + alerts with a button to where each gets fixed), goals, activity; facts in Client profile / Care & contract / School & work cards; contacts; required documents as "x of y uploaded". Other tabs only lost their title cards (compact row with description + buttons); their content comes next, one tab at a time.
- [x] Client file, Medical dossier tab: critical medication called out on top; medication list (dose, route, frequency, as-needed limit and reason, times, who gives it, linked diagnosis, period) next to a narrow diagnoses column; past diagnoses folded away; stat cards and the 7-column table removed. Also repaired 12 garbled Dutch strings (é, ë, ï, ö) in messages/nl.json.
- [x] Client file, Appointment card tab: section index on the left, all 11 sections in one card, each section edited and saved on its own (saves the whole card with that section changed); Download PDF; breadcrumb says Appointment card. Backend blocker found: RLS on `appointment_card` uses `can_access_client()` with unscoped `APPOINTMENT_CARD.*` permissions, so reading, saving and the PDF always failed. Fixed in maicare_go migration 000015: permissions renamed to scoped `CLIENT.APPOINTMENT_CARD.*` (admin all clients, coordinator assigned only). The tab, pencils and Download PDF now follow those permissions.
- [x] Client file, Goals tab: goals grouped by topic (last result + High only when high, progress history and edit buttons) next to an Evaluation card (overdue / due in N days, why goals are locked, Continue or Start evaluation) and Past evaluations. The edit dialog now opens filled in (maicare_go returns topic_id, description, sort_order). Also: English `edit_goal` texts were missing, progress labels in sentence case, TabNav keeps the active tab in view on phones.
- [x] Client file, Progress reports tab: journal grouped by day (time, title, mood, first two lines, type and author), type filter and paging on the server (the old search and filters only covered one page), delete asks in an app dialog, the one-page summary boxes and bright type pills removed, the tab's own New button dropped (the client header has it). Report type labels in sentence case; Dutch typo Ochtenrapport fixed.
- [x] Client file, Contracts tab: the contract that covers care today comes first (period with a progress bar, days left, renewal reminder, price, hours, VAT, approval date, attachments), with a warning when it is inside the reminder period or when no approved contract runs today. Drafts, upcoming and ended contracts are listed below with status labels. The doubled heading, Dutch-only dates and the cut-off phone table are gone. Needs maicare_go: the client contract list now returns status, sender, price, hours, VAT, approval date and attachment count. Dutch "cliënten" capitalised.
- [x] Client file, Involved employees tab: care team grouped by role (counseling, specialists, case management, other) with edit and remove icons, the coordinator in its own small card on the side (no longer shown twice), remove and unassign ask in an app dialog that says what happens, toasts after each change. Role names now come from the app messages in English and Dutch (the backend catalog is Dutch only). All client tabs now show the client name in the breadcrumb through one shared helper (five tabs showed "Client Detail").
- [x] Contract detail (group C): header with care name, status label, client link and actions; one contract card (period with progress bar, days left or starts/ended, renewal reminder, then price, VAT, hours, financing, type, approval date, and departure when set); attachments as a plain list; sender on the side. The four big number tiles, the large client card (with BSN) and the in-page breadcrumb are gone; the top breadcrumb shows the care name. Edit and status buttons only show with CONTRACT.UPDATE. Fixed: the edit form got no client ID from this page, so saving failed the "client is required" check.
- [x] Employee detail (group C): plain header (initials, name, service status, position · department · number, reset password and edit); six cards in two columns: work (manager links to their page), access role (change in a small dialog, toast after), contact (work email and phone clickable), employment contract, personal and status. Removed the invented job description, the "Operational notes" placeholder card, the "Team snapshot" card and the repeated contract tiles. All text translated; dates follow the language. Reset password and edit need EMPLOYEE.UPDATE (as the backend does). Dutch "Uit dienst" for out of service changed to "Niet inzetbaar".
- [x] Invoice detail (group C): invoice number as the title with status, credit note and "Overdue N days" labels (the due date was always red before); one invoice card (billed to, for client, lines that stack on a phone, totals with paid and balance due); payments card with a paid bar and a plain list; details card. Creating a credit note now asks first and says it cannot be undone (it was one click). Cancelled invoices no longer offer a credit note, payments or a balance due. The four total tiles, the timeline card and the expandable payment rows are gone; the edit sheet keeps its behaviour with lighter styling. Buttons follow INVOICE.* permissions.
- [x] Incident detail (group C): type as the title with severity and confirmation labels, client (linked), time and location under it; one report card that reads top to bottom (what happened, impact, cause, measures and prevention, follow-up); details, notification and record cards on the side. The client name now shows (the API never sent it, so it said "Unknown Client"). Confirming never worked (the page sent POST, the API takes PUT); it now asks first and names who gets the email. The notification card lists the client's contacts who receive incident reports and flags unverified ones, since only verified contacts get the email; the addresses typed on the incident are shown as "Other addresses noted" because nothing emails them. A failed PDF export now shows a toast. Buttons follow CLIENT.INCIDENT.* permissions.
- [x] Intake detail (group C): client name as the title (was "Intake Details") with the conclusion as a coloured label (it always showed a green tick, even for "Unsuitable") and a "Client" label once converted; "Open client file" links to the client (the intake API now returns client_id). Main column: an Assessment card (conclusion, notes, risk assessment, family and psychological situation, self-sufficiency bar, goals asked for at registration) and one Goals list per topic with level and priority labels. Side: Details and Record cards. "Make client" (was "Promote to Client") now asks first and says what it creates; it used to run on one click. Buttons follow the API permissions: goals and processing need INTAKE_FORM.UPDATE (the goals button checked CREATE and "Process intake" checked nothing). Participants show translated labels instead of raw values. The BSN is no longer in the header.
- [x] Registration detail (group C): client name with status and "N risks" labels, "Registered <date> · referred by <name, organisation>" under it. Main column: an Intake card once processed (date or proposed dates, location, admission type, processed by), an Application card (care asked for, reason, goals, a risk box that lists only the marked risks and names the rest in one line), and a Documents list with full names (they were cut to "Re…") and Upload, Replace and Download per row. Side: Client, School and work, Referrer, Guardians. API fixes: unset dates came back as year 1 ("31 Dec 1"), now null; the detail response now includes risk_count (the badge said "Detected" with no number). "Waiting for selection" no longer reads "Wait list". The inline edit form is unchanged.
- [x] Organization detail (group C): name with "city · N locations · N employees · N clients" under it (the ID is gone), Edit organization (new here; it reuses EditOrganizationForm) and Add location. Main column: one Locations card with search and a plain list (name, full address, bed bar, Shifts and Edit spelled out); paging only shows when needed. Side: Details (address, email, KvK, BTW, last changed) and Totals (locations, clients in care, employees, free beds when every location is on the page). The gradient card, the three stat tiles and the cramped table are gone; it no longer scrolls 208 px sideways on a phone. Location search never filtered: the page sent `name`, the API reads `search`.
- [x] Calendar (group D): plain header "Calendar" with "Showing: My appointments / <employee>" and New appointment; the calendar is one card with the toolbar inside (‹ Today ›, period, status, Month/Week/Day/List). Weeks start on Monday. Month cells list up to three one-line appointments (dot, time, title) and "+N more" opens the day; week and day views are lighter; the list view is plain rows per day and is what a phone opens on. The empty-range box is now a short status in the toolbar. Fixes: the Calendar component crashed on every load (state_unsafe_mutation from changing a month-grid date inside $derived); appointments could never be saved (the schema used isoDateTime, which rejects the full timestamps the picker gives; now isoTimestamp); after a save the window never closed (closeWorkflow refused while the saving flag was still set); "All employees" really meant your own appointments and now says "My appointments". With APPOINTMENT.VIEW_ALL you can now open and edit another employee's appointments (backend: VIEW_ALL in the event lookup, migration 000016 for the attendee rules; the list also now refuses another employee's calendar without VIEW_ALL).
- [x] Schedules (group D): plain header "Schedules" with "location · city · N shifts a day", the location picker and Auto-generate week; the roster is one card with the toolbar inside (‹ This week ›, "Week 48 · 23–29 Nov 2026", an "Open shifts: N" or "All shifts filled" label, Week/Month). Week: a row per location shift (dot, name, times, +1 day for night shifts) and a column per day with "filled/total" in the header; names are plain lines with the shift colour on the left (wrap instead of cut off), an empty shift today or later is an orange "Open" button that opens the assign panel, past empty shifts stay quiet. A new "Other times" row shows custom shifts. Month: per day each shift with a count, "Open", or "Not planned" for empty days; the day number opens that week. On a phone the grid scrolls inside the card with the shift column pinned. Removing someone from a shift now asks first (it was one click on a hover X). Buttons follow SCHEDULE.CREATE / SCHEDULE.DELETE. The assign panel: location and date (written out) under the title, sentence-case labels, a plain shift time line instead of a card, repeat options say what they do ("every day until the end of the week"), translated errors; "Other times" opens it on Custom time. Fixes: custom shifts never showed anywhere (they matched no location shift and were dropped), and custom times were read as UTC (an hour off); all dates were fixed to English. The Auto-generate window is unchanged.
- [x] Group G, outside the app (login, 2FA, register; there is no separate registration preview page): plain card with a 22px title, one error banner, a language switcher, no glass or staggered animations; the register form is one card per step with dividers and compact numbered steps ("Step n of 6" on a phone). Fixes: `/nl/login`, `/nl/2fa` and `/nl/register` bounced to the English pages (the route guard checked the path with its language prefix); a 2FA account now goes on to the 2FA page instead of stopping with an error; Enter did nothing on 2FA and "Back to login" could never leave it; dead links (forgot password, privacy, help) and the 2FA "Resend" button that did nothing are gone; register fields that should span two columns now do, and the application date no longer defaults to yesterday just after midnight. 40 register labels in sentence case (shared keys such as first name and postal code change app-wide).
- [x] Group E, forms and wizards: section headings in sentence case instead of bold uppercase, no cards inside dialogs, status tones instead of emerald/amber/rose, 36px controls, about 100 Title Case labels in sentence case, hard-coded English translated (the client file upload dialog was English only). New invoice: page header, plain cards, lines as one list with a Ready label, one primary action ("Create draft invoice"). View progress report: delete asks in the dialog instead of the browser box. Fixes: every intake made in the wizard saved an evaluation interval of 0 weeks (it sent `evaluation_interval_weeks`, the API reads `evaluation_intervals_weeks`; older wizard intakes still have 0); self-sufficiency is 0–5 in the database but the wizard allowed 0–100 and the intake page showed "/ 100"; the edit-intake dialog required conclusion notes the wizard leaves optional; goal create/update failures were silent.
- Follow-ups noticed during group A:
  - Shared components: `StatCard` colours should take the status tones (success/warning/info/error) instead of emerald/amber/rose; a small `Avatar` component for the initials circle; `Button` with `href` for link actions (invoices "Create invoice"); `SegmentedControl` doc comment still lists the old colour names.
  - Waiting list title says "Wait list" but its breadcrumb says "Waiting list".
  - Registrations and intakes format dates with a fixed `nl-NL`; some delete-modal texts and tooltips are hard-coded English.
  - Local seed: registrations have an empty submission date (shows as "31 dec 1").
  - Breadcrumbs are built from the URL: list pages show English path names in Dutch, and `/nl/...` paths add an "Nl" crumb.
  - After logout from a Dutch page, a failed API call (401) sends you to the English `/login` (`src/lib/api/client.ts`); `src/hooks.client.ts` exports a `handle` SvelteKit never runs; register still confirms with `alert()`; the `LanguageSwitcher` menu and `FileUpload` still use the old style.
  - Forms: `GenericSearch` and `EmployeeSearch` are unused (the 2 check warnings); `RichTextEditor` still has the old radius and toolbar size; the create-goal "AI suggest" fills canned text when no backend is passed.
  - Schedules: "open" only means nobody is planned; the API has no staffing target per shift (e.g. 2 people on the evening shift).

### Order and parallel work

- Stage 1 runs **one step at a time**: each step touches every page, so parallel work would collide.
- Stage 2 group A runs in **parallel batches after the pilot** is agreed.
- Groups B to F run **one page at a time**, with a before/after review, because those are where design decisions come up.
