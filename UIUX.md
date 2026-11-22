# MaiCare UI

How the shared UI is built and how to work on it.

- **Colors, shape, type, spacing:** [STANDARDS.md §8 Design System](STANDARDS.md#8-design-system). Tokens live in `src/routes/layout.css`. That section is the only source of truth for visual rules; this file does not repeat them.
- **The old "Nexus Zinc" system (zinc greys, indigo brand, orange secondary) is retired.** Do not copy zinc/indigo classes from older code. They have been removed; the settings theme picker keeps one literal dark swatch on purpose.

## Component showcase: `/dev/ui`

Run `bun run dev` and open `http://localhost:5173/dev/ui/`. No login is needed. The page shows every shared component in every state (default, error, disabled, loading, empty) and has a light/dark switch at the top.

- It exists only on the dev server: `+page.ts` returns 404 in production builds, and the login bypass in `src/routes/+layout.ts` applies only when `dev` is true.
- Each section is its own file in `src/routes/dev/ui/sections/`, so work on different components does not touch the same file.
- **When you change a shared component, check it on the showcase in light and dark mode.** When you add a component or a new prop or state, add it to the matching section file. To add a section, create a file there, add it to `+page.svelte`, and add it to the nav list.

## Shared components (`src/lib/components/ui`)

Use these instead of writing raw elements with ad-hoc styling. Read the component's `Props` for the full API.

| Area        | Components                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Actions     | `Button` (primary, secondary, ghost, destructive; `isLoading`)                                                                       |
| Text fields | `Input`, `Textarea` (label, error, size `sm`/`md`/`lg`)                                                                              |
| Choices     | `Checkbox`, `Switch`                                                                                                                 |
| Selects     | `Select`, `Combobox` (type to search, async), `MultiSelect`, `MultiCombobox` (async), `YearSelect`, `FilterMenu`, `SegmentedControl` |
| Dates       | `DatePicker`, `DateTimePicker`, `RRuleBuilder`, `Calendar` (full appointment calendar)                                               |
| Overlays    | `Modal`, `Sheet`, `DropdownMenu` + `DropdownMenuItem`, `Tooltip`, `OnboardingTip`, `WelcomeModal`                                    |
| Feedback    | `Toast` (via `toast` state), `InlineErrorBanner`, `EmptyState`, `AccessDenied`                                                       |
| Data        | `DataTable`, `Pagination`, `StatCard`, `Breadcrumbs`                                                                                 |
| Other       | `FileUpload`, `RichTextEditor`, `LanguageSwitcher`, `PermissionGuard`                                                                |

Control sizes come from `_sizes.ts` (`SelectSize`). Components not yet on bits-ui position their floating panels with the homemade `floating` and `portal` actions in `src/lib/actions`.

### Naming

Components use the standard names that bits-ui, Radix and shadcn use, so the name tells you what the component does:

- **Select**: pick one value from a short fixed list. **MultiSelect**: same, several values.
- **Combobox**: type to search, pick one (options can load from the API). **MultiCombobox**: same, several values.
- **DropdownMenu**: a menu of actions (edit, delete, log out), not a value picker.
- **Switch**: on/off setting. **Checkbox**: one item in a list or form.
- **SegmentedControl**: a row of pills where exactly one is active (status filters).
- **FilterMenu**: a menu of filter options for a list page.
- **Modal**: centered dialog. **Sheet**: panel that slides in from the side.

## Interactive primitives: moving to bits-ui

[bits-ui](https://bits-ui.com) (headless, Svelte 5) is installed. Interactive components are being rebuilt on it **one at a time, keeping each component's current props**, so pages do not change. bits-ui handles behavior: keyboard navigation, focus trapping and return, ARIA, positioning, scroll lock and outside clicks. Our Tailwind classes and tokens handle the look.

Planned order: Tooltip and DropdownMenu (these set the pattern), then Modal and Sheet, the Select family, DatePicker and DateTimePicker, and finally Checkbox and Switch. `Calendar`, `RichTextEditor` and `DataTable` stay custom.

Rules for a migrated component:

- Same props and bindings as before. If a prop must change, update every caller in the same change.
- Style with semantic tokens only (no zinc, indigo or other raw palette colors).
- Keyboard checklist on the showcase: Tab to it; open with Enter, Space or arrows; move with arrows; select with Enter; Escape closes and returns focus to the trigger.
- Check light and dark mode, the narrow (mobile) width, and the component inside a `Modal`.
- Reload the showcase after the dev server pre-bundles a new bits-ui part for the first time; the first load can fail with "Failed to fetch dynamically imported module". If it keeps failing after renaming files, restart `bun run dev`.

How a migrated component is built (see `Tooltip.svelte`, `DropdownMenu.svelte`, `DropdownMenuItem.svelte`):

- A short comment at the top says what the component is and what bits-ui handles.
- Our `Props` interface stays the public API; bits-ui parts are an internal detail. Callers never import from `bits-ui` directly.
- Floating parts (`Content`) render in a `Portal`, with `sideOffset={8}` and `collisionPadding={10}`.
- Enter/exit animation: `forceMount` on `Content` plus the `child` snippet, rendering `{#if open}` with a Svelte transition on the inner element. Spread `wrapperProps` on an unstyled wrapper and `props` on the styled element.
- Style states with bits-ui data attributes (`data-highlighted:`, `data-disabled:`, `data-state=open`) instead of `:hover` or local state, so mouse and keyboard look the same.
- Done: **Tooltip**, **DropdownMenu**, **DropdownMenuItem**.

## Known drift (being cleaned up)

- Header controls without behavior: the "New" button, the search box, and the always-on notification dot in `AppHeader.svelte`. The admin dashboard shows hardcoded sample data.
- 147 uses of `text-[10px]`; heavy use of `font-bold` and uppercase `tracking-widest` labels.
- Some status colors still use raw Tailwind palettes (`rose`, `amber`, `emerald`, `cyan`, `sky`, `purple`) instead of the `success`/`error`/`warning`/`info`/`neutral` tokens.
