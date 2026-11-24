# ResQNet Design System

Goal: it should look like software built by a product team for people under
stress, not like a generated template. Reference points: GOV.UK Design
System (victim forms: clarity, one question per screen, error summaries) and
dense operations tools like Linear, Grafana and Sentry (ops dashboard).

## Tokens (define in tailwind.config + CSS variables first, then use only tokens)
Color
- navy-900 #0B1F3A (brand, top bar, primary buttons)
- navy-700 #17325C, navy-100 #E6EBF3
- ink #14202E (text), ink-muted #566274, ink-faint #7A8596
- bg #F3F4F6, surface #FFFFFF, border #D5DAE1, border-strong #AEB7C4
- action-orange #C2410C (emergency CTA, one per screen)
- success #1B6E3C, warning #A15C07, critical #B42318, info #1D4F91
All text/background pairs must meet WCAG AA (4.5:1).

Type
- Sans: IBM Plex Sans + Noto Sans Bengali, self-hosted, subset, `font-display: swap`.
- Mono for case references and coordinates: IBM Plex Mono. `tabular-nums` on
  all numeric columns.
- Ops: 14px/20px body, 13px tables, 12px captions. Victim: 17-18px body.
- Bangla needs more line height: 1.65-1.75. Test Bangla for clipped
  descenders and overflow, as strings run longer than English.
- Sentence case everywhere. No ALL CAPS headings. No decorative display font.

Shape and depth
- Radius: 4px controls, 6px panels, 0 on tables. Never rounded-xl/2xl/3xl.
- Borders (1px) define structure. Shadows only on popovers and dialogs.
- 4px spacing grid. Content padding 16/24.
- Motion: 120ms on hover, focus and expand only. Honor
  `prefers-reduced-motion`. No entrance animations, no parallax.
- Focus ring: 2px navy-900 with 2px offset, always visible.
- Icons: Lucide, 16 or 20px, stroke 1.5, one weight everywhere. No emoji
  as UI elements.

## Three separate indicator systems
1. Priority: a 4-step signal glyph (1 to 4 filled bars) + label +
   colored left edge on rows. CRITICAL red, HIGH orange, MEDIUM amber, LOW
   green, UNASSESSED gray with dashed glyph. Never color alone.
2. Case status: outlined chip with a small dot, using cool neutrals
   (slate, blue, teal) with no red/orange/green, plus a pipeline stepper on
   the detail page.
3. Verification: icon + text, no fill (shield-question, shield-check,
   shield-alert). Neutral text color.

## Ops layout
- 48px top bar (navy-900): product mark, global search, notifications, user menu.
- 208px left nav with text labels (collapses to icons below 1024px).
- Cases page is master-detail at >= 1280px (list ~440px, detail on the
  right); full-page detail on smaller screens.
- Tables: sticky header, compact/comfortable density toggle, row hover,
  keyboard navigation (j/k move, / focuses search, Enter opens), column
  alignment by type (numbers right-aligned), truncation with title tooltips.
- Filters: a single bar with removable chips; synced to the URL.
- Empty, loading (skeletons matching the real layout), and error states for
  every data view. Empty-state copy says what will appear here and what to
  do next. No illustrations.
- Charts: Recharts styled to tokens. Single-hue ramps, direct labels,
  light axes, no 3D, no donut with more than 4 segments (use bars). Every
  chart title states what is measured and the date range.

## Victim layout
- Single column, max width 480px, mobile first, thumb-reachable primary
  button fixed at the bottom.
- One decision per screen. Step indicator ("Step 2 of 6" / Bangla
  equivalent). Back always available.
- Visible labels above inputs (never placeholder-as-label). Help text below.
- Error summary at the top with links to the fields. Plain wording that says
  what to do.
- Tap targets >= 48px. Counts use steppers with an explicit "I don't know".
- `inputmode="tel"` for phone, `inputmode="numeric"` for counts.
- Persistent footer line: national emergency number 999.
- Visible state for connectivity and draft: "Saved on this phone",
  "Waiting to send", "Sent".
- Bangla copy: plain, spoken-register Bangla a flood-affected villager
  would understand. No transliterated English where a common Bangla word
  exists. Mark all `bn` strings in `locales/bn.json` for native-speaker
  review.

## Map markers
Case = circle with priority-colored ring; resource = square; team =
diamond. Approximate/address-only locations are drawn as a translucent
circle (accuracy radius) instead of a point. Legend always visible.

## Banned patterns (enforced by `npm run design-lint`)
Create `frontend/scripts/design-lint.mjs`. It fails the build on any of
these in `src/`:
- Tailwind classes: `rounded-2xl`, `rounded-3xl`, `shadow-lg`, `shadow-xl`,
  `shadow-2xl`, `backdrop-blur*`, `bg-gradient-*`, `from-*`, `via-*`, `to-*`
  gradients, `text-transparent`, `animate-bounce`, `animate-pulse` (except
  skeletons), indigo/violet/purple/fuchsia palette classes.
- Emoji characters in JSX or i18n strings.
- Raw hex colors outside the token files.
- Lorem ipsum or invented statistics, testimonials, partner logos.

Also avoid by judgment: centered-everything hero sections, three identical
feature cards with icons in tinted circles, "Welcome to ResQNet!" headlines,
"Powered by AI" badges, stock illustrations, glowing buttons.

## Review process (applies to every frontend phase)
1. Build real components in `/dev/styleguide` (dev-only route) before
   building pages: buttons, inputs, steppers, chips, indicators, table,
   filter bar, empty/loading/error states, map marker legend.
2. Use the Antigravity browser to screenshot each page at 360px, 768px and
   1280px, in both Bangla and English, and attach screenshots to the
   walkthrough artifact.
3. Self-critique against this document: list at least 5 deviations and fix
   them before reporting completion.
4. Run `npm run design-lint`, `npm run typecheck`, `npm run test`.
