# 4. Frontend Application, UI Flows & Design System

## 4.1 Tech Stack & Configuration (`IMPLEMENTED`)

- **Framework:** React `^18.2.0`, TypeScript `^5.2.2` (`strict` mode, zero `any`), Vite `^5.1.6` (`server.port = 5173`, `host = "127.0.0.1"` in `vite.config.ts`).
- **State & Forms:** `@tanstack/react-query` (`^5.28.4` provider in `App.tsx`, though pages currently subscribe directly via Firestore `onSnapshot` / service calls rather than `useQuery` wrappers), `react-hook-form` (`^7.51.1`) + `zod` (`^3.22.4`) installed in `package.json` for planned multi-step validation.
- **Routing:** `react-router-dom` (`^6.22.3`) in `frontend/src/routes/index.tsx`.
- **Maps & Icons:** `leaflet` (`^1.9.4`) with OpenStreetMap tiles, `lucide-react` (`^0.359.0`).
- **Charts & PWA (`PLANNED` integration):** `recharts` (`^2.12.3`) and `vite-plugin-pwa` (`^0.19.5`) are installed in `package.json` but not yet wired into UI pages or `vite.config.ts`.

---

## 4.2 Application Route Map

| Route Path | Component | Access Guard | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `DashboardPage` | Public | **`IMPLEMENTED`** | Live KPIs from `public_cases` + `resources`, recent 5 public cases (`limit: 5`). |
| `/reports` | `ReportsPage` | Public (Role-Scoped Data) | **`IMPLEMENTED`** | Coordinators see all `/cases`; citizens see own `/cases`; visitors see `/public_cases` (currently without query `limit()`). |
| `/report` | `ReportEmergencyPage` | Public | **`IMPLEMENTED`** | Single-screen emergency intake + atomic batch write + token confirmation. |
| `/map` | `MapPage` | Public | **`IMPLEMENTED`** | Leaflet OSM map of `/public_cases` with priority/category filters and fly-to list. |
| `/track` | `TrackCasePage` | Public | **`IMPLEMENTED`** | Token lookup (`?token=...` or `?id=...`) against `/public_tracking/{token}` + 5-stage progress stepper (`SUBMITTED`, `UNDER_REVIEW`, `VERIFIED`, `IN_PROGRESS`, `CLOSED`). |
| `/resources` | `ResourcesPage` | Public Read / Coordinator Write | **`IMPLEMENTED`** | Live `/resources` table; coordinator-gated Add, Edit, Confirm, Recheck, Delete. |
| `/login` | `LoginPage` | Public | **`IMPLEMENTED`** | Google Sign-In button, active profile & role badge, sign-out, 999 reminder. |
| `/access-denied` | `AccessDeniedPage` | Public | **`IMPLEMENTED`** | Clear non-coordinator denial notice with safe links back to `/`, `/report`, `/track`. |
| `/coordinator` | `CoordinatorDashboardPage` | `RequireCoordinator` | **`IMPLEMENTED`** | Fail-closed triage console, priority/status breakdown, urgent queue, AI panel. |
| `/ops` & `/ops/*` | `CoordinatorDashboardPage` / Redirect | `RequireCoordinator` | **`PARTIALLY IMPLEMENTED`** | `/ops` aliases `/coordinator`; `/ops/*` redirects to `/coordinator`. Dedicated sub-routes (`/ops/cases/:id`, `/ops/teams`, `/ops/assignments`, `/ops/reports`, `/ops/users`, `/ops/audit`, `/ops/settings`) are `PLANNED`. |
| `/dev/styleguide` | — | Dev Only | **`PLANNED`** | Required by `docs/DESIGN.md` for component review; not yet created. |
| `/victim/help` | — | Public | **`NOT IMPLEMENTED`** | Referenced in `docs/SPEC.md §4`; not yet created. |

---

## 4.3 Design System & Automated Linting (`docs/DESIGN.md`)

`frontend/tailwind.config.js` and `frontend/src/index.css` encode the binding design tokens:

| Token | Value | Usage |
| :--- | :--- | :--- |
| `navy-900` / `navy-700` / `navy-100` | `#0B1F3A` / `#17325C` / `#E6EBF3` | Top bar, primary structural surfaces, focus rings (`2px solid #0B1F3A`, `2px` offset). |
| `ink` / `ink-muted` / `ink-faint` | `#14202E` / `#566274` / `#7A8596` | High-contrast body text, metadata, captions. |
| `bg` / `surface` / `border` / `border-strong` | `#F3F4F6` / `#FFFFFF` / `#D5DAE1` / `#AEB7C4` | 1px bordered panels on neutral canvas. |
| `action-orange` | `#C2410C` | Primary emergency CTA (one dominant emergency action per screen). |
| `success` / `warning` / `critical` / `info` | `#1B6E3C` / `#A15C07` / `#B42318` / `#1D4F91` | Semantic status and alert borders. |
| Radii & Typography | `4px` (`DEFAULT`), `6px` (`panel`), `0px` (`none`); `IBM Plex Sans`, `Noto Sans Bengali`, `IBM Plex Mono` | Motion capped at `120ms` with `prefers-reduced-motion` override. |

### `npm.cmd run design-lint` (`frontend/scripts/design-lint.mjs`) — `IMPLEMENTED`
Scans all `.ts`, `.tsx`, `.js`, `.jsx`, `.json`, and `.css` files under `frontend/src/` and fails the build on:
- Banned rounded classes (`rounded-2xl`, `rounded-3xl`)
- Heavy shadows (`shadow-lg`, `shadow-xl`, `shadow-2xl`) and `backdrop-blur*`
- Gradient classes (`bg-gradient-*`, `from-*`, `via-*`, `to-*`), `text-transparent`, `animate-bounce`
- Off-palette colors (`indigo`, `violet`, `purple`, `fuchsia`)
- Unicode emoji characters (enforcing Lucide icons) and `lorem ipsum`
- Raw hex colors outside `.css` token definitions and `tailwind.config.js`

### Design Compliance Gaps (`PARTIALLY IMPLEMENTED` / `IN PROGRESS`)
Inspection of current components against `docs/DESIGN.md` identifies the following remaining visual refinements:
1. **Three Indicator Systems:** `StatusBadge.tsx` renders filled badges with warm warning/orange colors for `UNDER_REVIEW`/`IN_PROGRESS`, whereas `DESIGN.md` specifies: (a) Priority = 1–4 bar signal glyph + left row border, (b) Status = cool-neutral outlined chip with small dot, (c) Verification = un-filled `shield-question` / `shield-check` / `shield-alert` icon + text.
2. **Ops Layout Structure:** `AppShell.tsx` currently uses a horizontal top navbar (`h-14` = 56px) rather than `DESIGN.md`'s 48px top bar + 208px collapsible left sidebar + master-detail split on `/reports` at `>=1280px`.
3. **Font Self-Hosting:** `tailwind.config.js` references `'IBM Plex Sans'`, `'Noto Sans Bengali'`, and `'IBM Plex Mono'`, but local `@font-face` / `.woff2` subset font files are not yet bundled under `frontend/public/` or `src/assets/`.

---

## 4.4 Internationalization (`bn` / `en`) & Localization Audit (`IMPLEMENTED`)

- **Configuration (`frontend/src/shared/i18n/index.ts`):** Defaults to Bangla (`"bn"`), persists choice in `localStorage` (`resqnet_language`), updates `<html lang="...">`, and exposes `toBanglaDigits(num, locale)` converting `0-9` to `০-৯`.
- **Symmetry:** `verify-mvp.mjs` verifies 100% key parity across `src/locales/bn.json` (237 lines, marked with `_review_note` for native-speaker review) and `src/locales/en.json` (236 lines).
- **Known Residual Gaps:**
  - A few secondary labels in `ReportEmergencyPage.tsx` (e.g., `"District"`, `"Latitude (Auto-filled / GPS)"`, `"Public Case Reference"`), `ReportsPage.tsx` (`"Verification:"`, `"Open Public Tracking View"`), and `ResourcesPage.tsx` (`"Add New Resource"`, `"Edit Resource"`, category dropdown options) use inline English strings rather than `t(...)` keys and should be migrated to `bn.json`/`en.json`.
  - `en.json` `track.subtitle` still references an `"8-character Tracking ID (e.g. RQ-7K3M9X)"`, whereas `TrackCasePage.tsx` queries `/public_tracking/{trackingToken}` using the 24-character token.

---

## 4.5 Demo Showcase Engine (`IMPLEMENTED` — Isolation Cleanup `IN PROGRESS`)

`demoDataService.ts` seeds 7 realistic Bangladesh disaster scenarios (`RQ-7K3M9X` Feni flood, `RQ-4D8N2Y` Sylhet water crisis, `RQ-9P1W6V` Kurigram embankment breach, `RQ-3B5E8K` Dhaka fire, `RQ-6H9Q2L` Sitakunda landslide, `RQ-8M4T7J` Sunamganj medical, `RQ-2V5X8P` Teknaf cyclone) and 6 demo resources in `localStorage`.

> [!WARNING]
> **Observed UI Discrepancy:** While all active pages (`DashboardPage`, `ReportsPage`, `ReportEmergencyPage`, `TrackCasePage`, `MapPage`, `ResourcesPage`, `CoordinatorDashboardPage`) read and write live **Cloud Firestore**, `AppShell.tsx` still renders `<DemoBanner />` unconditionally (`show = true`), and `CoordinatorDashboardPage.tsx` displays `t("coordinator.demoNotice")` claiming operations run on browser local storage. Gating these banners behind an explicit demo-mode flag (`VITE_DEMO_MODE` or `app_settings/config.is_demo_mode`) is queued as part of UI cleanup.
