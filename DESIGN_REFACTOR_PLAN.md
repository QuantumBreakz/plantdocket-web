# PlantDocket Web — Design System & Refactoring Plan

**Reference source audited:** `http://192.168.18.9:8080/` (SmartLogics site, including its dedicated `/plantdocket` product page and `ProductMock.tsx` workbench)  
**Target codebase:** `plantdocket-web` (Next.js 16, React 19, Tailwind CSS v4)  
**Status:** Draft for alignment before implementation

---

## 1. The Design Scheme End-to-End (What We Probed)

The SmartLogics site uses an **"Industrial-Editorial / Swiss Architectural Blueprint"** design language — calm, high-trust, dense where it needs to be, and completely free of generic SaaS clutter. Even better, the site's `/plantdocket` page already defines a **`ProductMock`** 3-pane PlantDocket workbench in this exact visual language.

### The 6 Non-Negotiable Visual Rules
1. **Warm Paper Ground + Deep Charcoal Ink + Industrial Blueprint Blue:**
   - The page ground is **warm off-white paper (`#f6f3eb`)**, not stark `#ffffff`.
   - Primary text and dark chrome use **deep charcoal ink (`#101014`)**.
   - Elevated app panes, tables, and cards sit on paper as crisp **`#ffffff`** surfaces with `1px` `rgba(16,16,20,0.10)` hairlines — **no heavy drop shadows**.
   - Technical/document areas (preview/current-revision banner, upload dropzone) use a cool **blueprint tint (`#f3f6fa`)**; app toolbars use **subtle warm chrome (`#f7f7f5`)**.
2. **Strict Blue Rationing on Dark Surfaces:**
   - Saturated brand blue (`#2b6eb8`) is used **only** on light paper/white surfaces.
   - On dark `#101014` (`ink`) surfaces, all brand accents, active links, and fills remap to **light azure (`#9cc6f2`)** (with `#101014` ink text on filled azure buttons/badges) so nothing suffers from dark-on-dark hue collapse.
3. **Crisp, Near-Square Geometry ("Not Bubbly"):**
   - Buttons, inputs, selects, and chips use **`2px`** radius.
   - App windows, panels, and cards use **`3px`** radius.
   - Pill shapes (`999px`) are **strictly rationed** for semantic status badges (`Approved, current`, `Scanning`, `Held`) and circular monogram avatars (`AA`, `EE`).
   - Buttons have **zero hover lift and zero drop-shadow glow** — hover is strictly a crisp background/color flip (`#2b6eb8` → `#101014`).
4. **Hairline Architecture Over Boxed Clutter:**
   - Tables, workspace lists, and section blocks use crisp `1px` hairlines (`rgba(16,16,20,0.10)` or `#101014` top rules) instead of noisy nested boxes or gray zebra striping.
5. **Typography & Tabular Precision:**
   - **`DM Sans`** (variable) for all UI, headings, and body copy; **`Space Grotesk` (700)** for the `PlantDocket` brand wordmark; **`ui-monospace` with `tabular-nums`** for revision numbers, file sizes, SHA-256 digests, and UTC timestamps.
   - Form labels use **`10px` bold uppercase with `0.14em` tracking** (`text-black/50`) — crisp, architectural, and scannable.
   - Primary headings use tight negative tracking (`-0.03em`), sentence case, never screaming all-caps.
6. **Consistent Crisp Iconography (`lucide-react`):**
   - Replace raw emojis (like `📁`) with `lucide-react` stroke icons (`14px`–`16px`, `strokeWidth={1.75}`–`2`).

---

## 2. Exact Design Token Specification (Tailwind v4)

We will replace the current minimal `src/app/globals.css` with a full token layer in `@theme inline`:

| Token | Value | Usage |
| --- | --- | --- |
| `--color-paper` | `#f6f3eb` | Main page background |
| `--color-surface` | `#ffffff` | Elevated workbench panes, tables, auth/form cards |
| `--color-chrome` | `#f7f7f5` | App window toolbars, table headers, sub-bars |
| `--color-canvas` | `#f3f6fa` | Technical viewport (current approved revision panel, upload dropzone) |
| `--color-ink` | `#101014` | Primary text, dark topbar/nav chrome, primary button hover |
| `--color-brand` | `#2b6eb8` | Primary buttons, active indicators, kickers, focus rings, links |
| `--color-azure` | `#9cc6f2` | Brand accent on dark `#101014` surfaces |
| `--color-muted` | `rgba(16, 16, 20, 0.55)` | Secondary metadata, breadcrumbs, captions |
| `--color-subtle` | `rgba(16, 16, 20, 0.40)` | Superseded revisions, timestamps, placeholders |
| `--color-border` | `rgba(16, 16, 20, 0.10)` | Hairline dividers, pane borders, table rows |
| `--color-border-strong` | `rgba(16, 16, 20, 0.22)` | Inputs, outline buttons, selects |
| `--color-row-hover` | `rgba(43, 110, 184, 0.08)` | Active/hover table & catalog rows |
| `--color-ok` / `--color-ok-bg` | `#1f7a52` / `rgba(31, 138, 91, 0.12)` | `Approved, current`, `Saved` status pill/banner |
| `--color-warn` / `--color-warn-bg` | `#8a5a12` / `rgba(242, 179, 102, 0.25)` | `Draft`, `In review`, `Uploading`, `Scanning`, `Restricted` |
| `--color-danger` / `--color-danger-bg` | `#b91c1c` / `rgba(239, 68, 68, 0.10)` | `Held`, errors, destructive actions |
| `--radius-control` | `2px` | Buttons, inputs, selects, chips |
| `--radius-panel` | `3px` | Workbench containers, cards, banners |

**Focus ring (global `:focus-visible`):** `outline: 2px solid #2b6eb8; outline-offset: 2px; border-radius: 2px;`

---

## 3. Shared Component Primitives (`src/app/ui.tsx` + New Primitives)

We will keep `ui.tsx` clean and composable, adding reusable industrial-editorial primitives:

- **Buttons (flat, `rounded-[2px]`, `text-[13px]`/`14px`, `font-medium`, zero shadow/lift):**
  - `btnBrand`: `bg-brand text-white hover:bg-ink transition-colors`
  - `btnInk`: `bg-ink text-white hover:bg-brand transition-colors`
  - `btnOutline`: `border border-border-strong bg-surface text-ink hover:border-ink hover:bg-ink hover:text-white transition-colors`
  - `btnGhostLink`: Clean underlined/hairline action link (`text-brand hover:text-ink`) for inline table actions (`Download`, `Restore`, `Remove`)
- **Inputs & Labels:**
  - `fieldLabel`: `text-[10px] font-bold uppercase tracking-[0.14em] text-muted`
  - `input`: `rounded-[2px] border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-subtle focus:border-ink focus:outline-none`
- **Status Pills (`StatusBadge`):**
  - `rounded-full px-2.5 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1.5`
  - Maps all PlantDocket states cleanly:
    - `approved` / `effective` → Green (`#1f7a52` on `#1f8a5b/12`) + dot
    - `superseded` → Neutral muted (`text-subtle line-through`)
    - `draft` / `in_review` / `pending` / `reserved` / `pending_registration` → Amber (`#8a5a12` on `#f2b366/25`)
    - `held` / `returned` → Red (`#b91c1c` on `#ef4444/10`)
- **Monogram Avatar (`Avatar`):**
  - `h-7 w-7 rounded-full bg-ink text-white` (or `bg-azure text-ink` on dark header) displaying user initials (e.g., `Ada Admin` → `AA`).
- **Banners (`Banner`):**
  - Crisp `rounded-[3px]` with a `border-l-2` accent bar (green `#1f7a52` for `role="status"`, red `#b91c1c` for `role="alert"`) on tinted surface.
- **Workbench Container (`Panel`):**
  - `rounded-[3px] border border-border bg-surface` with optional `#f7f7f5` chrome header strip.

---

## 4. Screen-by-Screen Refactoring Map

Every existing route, Server Action, CSRF hidden field, `aria-label`, `role="alert"`, `role="status"`, and Playwright test selector will be **preserved 100%**.

| Route / File | Current State | Refactored Design (SmartLogics Scheme) |
| --- | --- | --- |
| **`src/app/layout.tsx` & `globals.css`** | System font, plain `#ffffff` background, OS dark-mode toggle. | Load `DM Sans` + `Space Grotesk` via `next/font/google`, warm `#f6f3eb` paper ground, full `@theme` design tokens, crisp `:focus-visible`. |
| **`src/app/header.tsx`** | Plain white bar with text link + `Sign out` text button. | Deep charcoal **`#101014`** topbar (`h-14`) with `Space Grotesk` `PlantDocket` lockup + live `#9cc6f2` status dot on the left; user monogram avatar + display name + crisp subtle `Sign out` button on the right (azure `#9cc6f2` hover). |
| **`src/app/w/[workspaceId]/layout.tsx`** | Plain horizontal text links under header. | Crisp **`#f7f7f5`** chrome workspace bar (`border-b border-border`) with workspace name, `lucide-react` icons for `Browse`, `Search`, `Trash`, `Members`, active-route indicator (`#2b6eb8` bottom rule via small client nav-link helper), and right-aligned squared role chip (`admin` / `contributor` / `viewer`). |
| **`src/app/login/page.tsx` & `activate/page.tsx`** | Plain unboxed centered form. | Centered editorial auth card (`rounded-[3px] border border-border bg-surface p-8`) sitting on `#f6f3eb` paper with a `border-t-2 border-brand` top rule, `Space Grotesk` wordmark, sentence-case kicker (`Employee workspace`), `10px` uppercase tracked labels, and full-width flat `#2b6eb8` submit button. |
| **`src/app/error.tsx`** | Plain unboxed error text. | Crisp `rounded-[3px] border border-border bg-surface p-8` card with `border-t-2 border-danger`, monospace error digest reference, and flat `Try again` button. |
| **`src/app/page.tsx` (Workspaces)** | Simple bordered `<ul>`. | Editorial hairline list (`rounded-[3px] border border-border bg-surface`) with kicker (`Workspaces`), workspace count, row hover tint `rgba(43,110,184,0.08)`, squared role chip, and `ArrowUpRight` icon. |
| **`src/app/w/[workspaceId]/f/[folderId]/page.tsx`** | Flat table with raw `📁` emoji and stacked inline forms. | **`ProductMock`-inspired Workbench**: `rounded-[3px] border border-border bg-surface` container with `#f7f7f5` chrome topbar (chevron breadcrumbs, `Restricted` amber pill, `Permissions` outline button), clean action strip for New Folder / Rename, integrated `Uploader` panel, and dense catalog table (`Folder`/`FileText` Lucide icons, semantic status pills, `tabular-nums` revision/size/date, hover tint, crisp `Next page` button). |
| **`src/app/w/[workspaceId]/f/[folderId]/uploader.tsx`** | Plain bordered box with native `<progress>`. | Technical **`#f3f6fa`** canvas dropzone panel (`border border-border rounded-[3px]`) with `Upload` icon, 500 MB spec badge, custom slim `#2b6eb8` progress bar + `tabular-nums` percentage, crisp `Pause` / `Resume` / `Cancel` / `Discard` controls, and green/red status banners. |
| **`src/app/w/[workspaceId]/d/[fileId]/page.tsx` & `download-button.tsx`** | Stacked sections + plain underlined buttons. | **Document Control Sheet**: Breadcrumb header + document title + `Move to trash` outline action; prominent **`#f3f6fa`** technical "Current approved revision" card with green `Approved, current` pill, `tabular-nums` metadata (Rev #, size, MIME, UTC approval date, short monospace SHA-256), and primary `#2b6eb8` **Download current revision** button; clean revision history ledger table with semantic state pills (`Superseded` in muted strikethrough, `Held` in red pill + reason) and crisp row actions. |
| **`src/app/w/[workspaceId]/search/page.tsx`** | Plain inline filter inputs + table. | `#ffffff` `rounded-[3px]` filter toolbar (`Name contains`, `Media type`, `Approved from`, `Approved to`) with `10px` uppercase tracked labels + primary `Search` button, followed by a crisp hairline results table with `tabular-nums` and status badges. |
| **`src/app/w/[workspaceId]/f/[folderId]/permissions/page.tsx`** | Plain form + table. | Back link with `ArrowLeft` icon, clear policy explanation callout (`border-l-2 border-brand bg-canvas`), styled restrict toggle card, hairline grants table with crisp `2px` selects, audit reason input, and primary `Save permissions` button. |
| **`src/app/w/[workspaceId]/members/page.tsx`** | Plain form + table. | `#ffffff` `rounded-[3px]` "Add member" toolbar + hairline members table with monogram avatars, account status pills (`active`/`pending`/`disabled`), inline role selector + `Save` outline button, and subtle destructive `Remove` action. |
| **`src/app/w/[workspaceId]/trash/page.tsx`** | Plain table. | Clear retention notice banner + hairline trash table with `tabular-nums` trashed/purge dates and crisp `Restore` outline action. |

---

## 5. Phased Implementation Plan

### Phase 1: Foundation & Tokens
1. Install `lucide-react` in `plantdocket-web` via `pnpm add lucide-react`.
2. Update `src/app/layout.tsx` to load `DM Sans` + `Space Grotesk` via `next/font/google` and attach CSS variables.
3. Rewrite `src/app/globals.css` with the full SmartLogics Tailwind v4 `@theme` tokens, paper ground, and `:focus-visible` ring.
4. Upgrade `src/app/ui.tsx` with shared button/input/label/badge/avatar/banner/panel primitives.

### Phase 2: Global Shell & Auth
5. Refactor `src/app/header.tsx` (dark `#101014` bar, `Space Grotesk` wordmark, live dot, monogram avatar) and `src/app/w/[workspaceId]/layout.tsx` (`#f7f7f5` chrome nav with active-tab highlight & Lucide icons).
6. Refactor `src/app/login/page.tsx`, `src/app/activate/page.tsx`, `src/app/error.tsx`, and `src/app/page.tsx` (workspaces list).

### Phase 3: Core Document Control Workbench
7. Refactor `src/app/w/[workspaceId]/f/[folderId]/page.tsx` and `uploader.tsx`.
8. Refactor `src/app/w/[workspaceId]/d/[fileId]/page.tsx` and `download-button.tsx`.

### Phase 4: Search, Permissions, Members, Trash & Verification
9. Refactor `search/page.tsx`, `permissions/page.tsx`, `members/page.tsx`, and `trash/page.tsx`.
10. Run `pnpm verify` (`eslint`, `next typegen && tsc --noEmit`, unit tests, `contract:check`) and visually verify rendered screens in the browser to confirm zero layout/contrast regressions.

---

## 6. Quick Alignment Decisions Before We Code

Please confirm these 3 preferences (my recommendations are marked):

1. **Workspace Navigation Style:**
   - **Option A (Recommended):** Dark `#101014` top header + `#f7f7f5` horizontal workspace bar (`Browse`, `Search`, `Trash`, `Members`) — keeps full width for wide document/revision tables and matches the `ProductMock` top chrome.
   - **Option B:** Persistent left dark `#101014` sidebar (`240px`) + light topbar.
2. **Theme Mode:**
   - **Option A (Recommended):** Warm paper light theme (`#f6f3eb` ground + `#101014` dark header chrome) across all devices — matches SmartLogics' exact visual identity and avoids unintentional dark-mode mismatches.
   - **Option B:** Support automatic OS dark mode (`prefers-color-scheme: dark`) using `#101014` ink ground + `#9cc6f2` azure accents.
3. **Font Loading:**
   - **Option A (Recommended):** Load `DM Sans` and `Space Grotesk` via `next/font/google` (self-hosted automatically by Next.js at build time — zero external requests at runtime!).
   - **Option B:** System fonts only (zero build-time font fetch).
