# MaiCare design direction

Agreed on 2026-11-22. **Not implemented yet.** Until it is, [STANDARDS.md §8](STANDARDS.md#8-design-system) describes the app as it is today. When the work lands, update §8 to match this document and mark the items below as done.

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
- The font: Plus Jakarta Sans. Inter remains an option to try later, but nothing is decided.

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

## How to build it (when we start)

1. **Shell first:** `Sidebar.svelte`, `AppHeader.svelte`, `(app)/+layout.svelte`. Dock them, resize them, move Support. One change, checked on every page.
2. **Shared pieces:** tokens in `src/routes/layout.css` (status colours), `Button` (secondary variant), `StatCard` (size), `DataTable` (row height, header style, tabular numbers), `InlineErrorBanner`. Add a shared **page header** component (icon, title, description, actions), because each page builds its own today. Check everything on `/dev/ui` in light and dark mode.
3. **Pages:** swap each page's title card for the page header component, `rounded-3xl` → `rounded-2xl`, uppercase and bold cleanup, raw status colours to tokens, one error banner. This can run in parallel by page group.
4. **Check at laptop size** (1366 × 768) in light and dark mode, then update STANDARDS.md §8.
