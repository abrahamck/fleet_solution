# FleetNexus React UI (`appfleet-nexus-ui-v2`) Migration Plan

* **Status**: Draft — Pending Decision Sign-Off
* **Date**: 2026-12-23
* **Target Folder**: `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/`
* **Fallback Folder (Untouched)**: `app-fleet-nexus-net/ui/appfleet-nexus-ui/` (Blazor WebAssembly)
* **Governing Proposal**: [ADR-024: React + TypeScript SPA Frontend Migration](../ADR/ADR-024-react-spa-frontend-migration.md) (`Proposed`)

---

## 1. Executive Summary & Strategy

This plan defines a **low-risk, parallel-folder migration** of the FleetNexus frontend from Blazor WebAssembly (`appfleet-nexus-ui`) to a **React + TypeScript SPA** (`appfleet-nexus-ui-v2`).

### Core Principles
1. **Zero-Impact Fallback**: The existing Blazor project (`app-fleet-nexus-net/ui/appfleet-nexus-ui/`), its `Dockerfile`, and its `nginx.conf` remain completely untouched throughout development and initial production soak. Rolling back is a single configuration switch in Render.
2. **Backend Contract Stability**: The ASP.NET Core 10 API requires **zero endpoint or schema changes**. The only backend edit needed is adding the new local dev (and optional staging preview) origins to the CORS policy in `Program.cs`.
3. **1:1 Functional Parity First**: Preserve all existing routes, API interactions, domain invariants (`I-002`, `INV-006`, `INV-009`), and UX workflows before introducing net-new product features.
4. **Feature Freeze Window**: Pause new feature additions to `appfleet-nexus-ui` once Phase 1 begins to avoid maintaining two UI codebases in parallel.

---

## 2. Open Decisions (Confirm Before Phase 0)

Resolve these five choices before writing any code:

| ID | Decision | Recommended Option | Alternative(s) | Impact on Estimate |
| :--- | :--- | :--- | :--- | :--- |
| **D-01** | **Styling & CSS Framework** | Reuse **Bootstrap 5.3 + Bootstrap Icons + existing `app.css` tokens** for fast visual parity | Migrate to Tailwind CSS + shadcn/ui immediately | Switching CSS frameworks adds **+40–60%** effort in Phases 2–3 |
| **D-02** | **Data Fetching & Forms** | **TanStack Query** (API caching/loading/invalidation) + **React Hook Form + Zod** (step & field validation) | Plain `fetch` + `useState` + manual validation | Recommended option cuts boilerplate and simplifies the 5-step wizard |
| **D-03** | **API Type Strategy** | **Strict TypeScript DTOs + Zod schemas mirrored 1:1 from C# models** under `src/types/` & `src/schemas/` *(Note: 14/16 API controller actions return untyped `IActionResult` without `[ProducesResponseType]`, so `/openapi/v1.json` currently omits response schemas — see `GAP-04`)* | Add `[ProducesResponseType(typeof(...))]` to API controllers first, then generate via `openapi-typescript` | Direct TS + Zod avoids touching backend controllers during migration |
| **D-04** | **Legacy `/carriers` Page** | **Retire / omit** from v2 (per ADR-012, FMCSA census was a learning experiment isolated from tenancy) | Port `Carriers.razor` (170 LOC) as-is | ~1–2 hrs if ported |
| **D-05** | **Production Hosting on Render** | Self-contained **Docker (`node:22-alpine` → `nginx:alpine`)** Web Service inside `appfleet-nexus-ui-v2/` (mirrors current setup) | **Render Static Site** (aligns with ADR-021, uses 0 web-service hours, requires SPA rewrite rule in Render) | Minimal effort difference; Static Site saves Render Hobby hours |

---

## 3. Architectural Alignment

### Conforms to Existing ADRs
- [ADR-002: Auth Flow Orchestration — API-Centric](../ADR/ADR-002-api-centric-auth-orchestration.md): React client calls `.NET Web API` (`/api/auth/login`, `/api/auth/signup`) exclusively; no `supabase-js` SDK or keys in the frontend.
- [ADR-005: Stateless JWT Validation](../ADR/ADR-005-stateless-jwt-validation.md): Client attaches `Authorization: Bearer <token>` on authenticated API requests and validates client-side JWT expiration (`exp`).
- [ADR-012: FMCSA Census Dataset Isolation](../ADR/ADR-012-fmcsa-census-dataset-isolation.md): Legacy carrier dataset remains isolated (retire or keep unauthenticated per D-04).
- [ADR-016: On-Demand Demo Tenant & Vehicle Seeding](../ADR/ADR-016-demo-tenant-on-demand-seeding.md): Preserve demo tenant login/experience on landing and dashboard views.
- [ADR-018: Multi-Step Input Wizard UX Pattern](../ADR/ADR-018-multi-step-input-wizard-ux-pattern.md): Preserve multi-step progressive validation, dot progress indicators, and Prev/Next/Submit navigation for Signup, Alpha Waitlist, and Contact creation.
- [ADR-019: State-Aware Dual-Mode Root Routing (`/`)](../ADR/ADR-019-state-aware-root-routing.md): Root `/` renders public Landing/Alpha Waitlist when unauthenticated and the KPI Dashboard when authenticated — without redirect loops.
- [ADR-020: Unified Inventory Workspace](../ADR/ADR-020-unified-inventory-workspace.md): `/inventory` serves both Vehicles and Contacts via tabbed navigation with shared search/filter/action patterns.
- [ADR-022](../ADR/ADR-022-vehicle-contact-many-to-many-join-entity.md) & [ADR-023](../ADR/ADR-023-polymorphic-contact-point-entity.md): UI models and forms support many-to-many vehicle-contact assignments and typed contact points (Phones, Emails, Addresses).

### Proposed Architecture Decision
- Proposes [ADR-024: React + TypeScript SPA Frontend Migration](../ADR/ADR-024-react-spa-frontend-migration.md) (`Status: Proposed`). Upon production cutover, `ADR-021` will also be updated to reflect the React SPA static build pipeline.

---

## 4. Target Solution & Directory Structure

The new React project lives alongside the existing Blazor project under `app-fleet-nexus-net/ui/`:

```text
app-fleet-nexus-net/ui/
├── Dockerfile                          # UNTOUCHED — builds legacy Blazor appfleet-nexus-ui
├── nginx.conf                          # UNTOUCHED — serves legacy Blazor appfleet-nexus-ui
├── docs/
├── appfleet-nexus-ui/                  # UNTOUCHED — Blazor WASM fallback
└── appfleet-nexus-ui-v2/               # NEW — React + TypeScript + Vite SPA
    ├── Dockerfile                      # Multi-stage: node:22-alpine (defaulted/non-empty ARG VITE_API_BASE_URL) -> nginx:alpine (EXPOSE 80)
    ├── nginx.conf                      # SPA routing + strict index.html no-cache + immutable assets
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── vitest.config.ts
    ├── index.html                      # Bootstrap 5.3, Bootstrap Icons, Inter font (if D-01 = Bootstrap)
    ├── .env.development                # VITE_API_BASE_URL=http://localhost:5067 (path-scoped negation in root .gitignore — GAP-01)
    ├── .env.production                 # VITE_API_BASE_URL=https://fleet-nexus-net-api.onrender.com (path-scoped negation in root .gitignore — GAP-01)
    ├── public/
    │   ├── favicon.png                 # Copied from appfleet-nexus-ui/wwwroot/
    │   ├── icon-192.png
    │   └── images/                     # logo.png, logo2.png, logo_name.png
    └── src/
        ├── main.tsx
        ├── App.tsx                     # Router, AuthProvider, QueryClientProvider
        ├── api/
        │   ├── client.ts               # Fetch/Axios wrapper, Bearer header, 401 handler, error parser
        │   ├── auth.api.ts
        │   ├── dashboard.api.ts
        │   ├── alpha.api.ts
        │   ├── vehicles.api.ts
        │   ├── contacts.api.ts
        │   └── carriers.api.ts         # Optional (per D-04)
        ├── auth/
        │   ├── AuthContext.tsx         # Mirrors CustomAuthenticationStateProvider (localStorage + JWT exp)
        │   ├── jwt.ts                  # Base64url payload decode + exp check
        │   └── ProtectedRoute.tsx      # Renders Access Denied card matching App.razor
        ├── types/
        │   ├── auth.types.ts
        │   ├── dashboard.types.ts
        │   ├── vehicle.types.ts
        │   └── contact.types.ts
        ├── styles/
        │   ├── tokens.css              # OKLCH/brand design tokens & WCAG AA semantic variables (tokens.md)
        │   └── app.css                 # Ported global styles (zero inline styles, prefers-reduced-motion, forced-colors)
        ├── layout/
        │   ├── MainLayout.tsx
        │   ├── MainLayout.module.css   # Ported from MainLayout.razor.css via Vite CSS Modules (GAP-02)
        │   ├── NavMenu.tsx
        │   └── NavMenu.module.css      # Ported from NavMenu.razor.css via Vite CSS Modules (GAP-02)
        ├── components/
        │   ├── AuthInput.tsx           # Fixes A3-001, A3-002, A3-003, A3-004
        │   ├── BaseDialog.tsx          # Fixes M4-002 (shared modal shell, focus trap, Esc close)
        │   ├── ConfirmDialog.tsx       # Replaces blocking window.confirm / window.alert in delete flows
        │   ├── RouteFocusManager.tsx   # Restores Blazor <PageTitle> + <FocusOnNavigate Selector="h1" /> (GAP-07)
        │   ├── NotFoundPage.tsx        # Fallback * (404) route component
        │   └── AccessDenied.tsx
        └── features/
            ├── auth/
            │   ├── LoginPage.tsx
            │   └── SignupPage.tsx
            ├── home/
            │   ├── HomePage.tsx        # Dual-mode router (ADR-019)
            │   ├── LandingView.tsx     # Public hero + 4-step Alpha Roadblock waitlist
            │   └── DashboardView.tsx   # Authenticated KPI cards & fleet metrics
            ├── inventory/
            │   ├── InventoryPage.tsx   # Tabbed Vehicles & Contacts workspace (ADR-020)
            │   ├── InventoryPage.module.css # Ported from Pages/Inventory.razor.css via Vite CSS Modules (GAP-02)
            │   ├── VehiclesTab.tsx
            │   ├── ContactsTab.tsx
            │   ├── VehicleDialog.tsx
            │   ├── ReassignModal.tsx
            │   └── contact-dialog/     # Fixes M4-001 (splits 996-line monolith into actual 5 wizard steps — GAP-06)
            │       ├── ContactDialog.tsx
            │       ├── StepIdentity.tsx
            │       ├── StepPhones.tsx
            │       ├── StepAddressEmail.tsx
            │       ├── StepCompliance.tsx
            │       └── StepReview.tsx  # Step 5: Operational Notes, Summary Review & Vehicle Assignments (+ inline Vehicle creation)
            └── carriers/               # Optional (per D-04)
                └── CarriersPage.tsx
```

### Minimal Repository & Backend Changes Required
1. **Root `.gitignore` (`GAP-01`)**: Add path-scoped negations strictly for the React v2 folder (keeping `.env.*` ignored everywhere else in the repo so backend/script secrets cannot be accidentally committed):
   ```gitignore
   !app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.development
   !app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.production
   ```
2. **API CORS Policy in `app-fleet-nexus-net/api/appfleet-nexus-api/Program.cs`**:
   - Add `http://localhost:5173` (Vite dev server), `http://localhost:4173` (Vite production preview server), and any temporary Render preview URL used for staging verification.
   - Keep all existing production origins (`https://fleetnexus.io`, `https://www.fleetnexus.io`) and Blazor dev ports intact so both UIs work simultaneously during migration.

---

## 5. Complete Functional Parity Matrix

### 5.1 Routes & Access Control

| Route | Auth Required | Current Blazor File | Target React Component | Notes |
| :--- | :---: | :--- | :--- | :--- |
| `/` | Dual-Mode | `Pages/Home.razor` (688 LOC) | `features/home/HomePage.tsx` | Unauthenticated = Landing + Alpha Waitlist; Authenticated = KPI Dashboard (ADR-019) |
| `/login` | Public | `Pages/Login.razor` (121 LOC) | `features/auth/LoginPage.tsx` | Email/password login; redirects to `/` on success |
| `/signup` | Public | `Pages/Signup.razor` (434 LOC) | `features/auth/SignupPage.tsx` | 5-step wizard (ADR-018): Email → FirstName → LastName → Password → ConfirmPassword + `sessionStorage["signup_state"]` (`GAP-03`) |
| `/inventory` | Authenticated | `Pages/Inventory.razor` (1,002 LOC) | `features/inventory/InventoryPage.tsx` | Tabbed Vehicles + Contacts workspace (ADR-020); unauthenticated shows Access Denied card |
| `/carriers` | Public | `Pages/Carriers.razor` (170 LOC) | `features/carriers/CarriersPage.tsx` | Optional per D-04 |
| `*` (404) | Public | `Pages/NotFound.razor` (4 LOC) | `components/NotFoundPage.tsx` | Fallback route |
| `/counter`, `/weather` | — | Template boilerplate | **Drop** | Default Blazor template pages; do not port |

### 5.2 API Endpoint Contract Inventory (16 Endpoints)

| HTTP Method | Endpoint | Auth | Request / Response Contract | Consuming View / Component |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `api/auth/login` | Public | `LoginRequest` → `AuthResponse` | `LoginPage` |
| `POST` | `api/auth/signup` | Public | `SignupRequest` → `AuthResponse` | `SignupPage` |
| `GET` | `api/dashboard/kpis` | Bearer | → `DashboardKpiDto` | `DashboardView` |
| `POST` | `api/alpha/register` | Public | Alpha waitlist payload → 200/201 | `LandingView` |
| `GET` | `api/vehicles` | Bearer | → `VehicleDto[]` | `InventoryPage` / `VehiclesTab` |
| `GET` | `api/vehicles/{id}` | Bearer | → `VehicleDto` | `InventoryPage` (before edit) |
| `POST` | `api/vehicles` | Bearer | `VehicleDto` → `VehicleDto` | `InventoryPage`, `ContactDialog` (inline) |
| `PUT` | `api/vehicles/{id}` | Bearer | `VehicleDto` → 200/204 | `InventoryPage` |
| `DELETE` | `api/vehicles/{id}` | Bearer | → 200/204 | `InventoryPage` |
| `POST` | `api/vehicles/{id}/reassign` | Bearer | `ReassignVehicleModel` → 200 | `ReassignModal` |
| `GET` | `api/contacts` | Bearer | → `ContactSummaryDto[]` | `InventoryPage` / `ContactsTab` |
| `GET` | `api/contacts/summary` | Bearer | → `ContactKpiDto` | `InventoryPage` / `ContactsTab` |
| `GET` | `api/contacts/{id}` | Bearer | → `ContactDetailDto` | `InventoryPage` (before edit), `ReassignModal` (CDL details) |
| `POST` | `api/contacts` | Bearer | `ContactUpsertRequest` → `ContactDetailDto` | `InventoryPage`, `VehicleDialog` (inline) |
| `PUT` | `api/contacts/{id}` | Bearer | `ContactUpsertRequest` → 200/204 | `InventoryPage` |
| `DELETE` | `api/contacts/{id}` | Bearer | → 200/204 | `InventoryPage` |
| `GET` | `api/carriers/top` | Public | → Carrier list | `CarriersPage` (optional per D-04) |

### 5.3 Critical Domain & UX Invariants to Preserve
- **Bidirectional Session Persistence & Browser Storage Contracts (`GAP-03`)**:
  - **`localStorage["auth_session"]`**: Blazor's `CustomAuthenticationStateProvider` serializes `UserSession` via `System.Text.Json` default C# casing (`{"AccessToken","RefreshToken","Email","UserId"}` — **PascalCase**) and deserializes case-sensitively. React `AuthContext` **must accept both PascalCase and camelCase on read, and serialize PascalCase on write** during the migration/soak period so active sessions carry over on cutover *and* survive an Instant Rollback to Blazor. Decode JWT `exp` claim on boot and auto-logout on expired token or API `401 Unauthorized`.
  - **`sessionStorage["signup_state"]`**: Preserve `{ CurrentStep, Email, FirstName, LastName }` (never storing passwords) across refreshes during the 5-step signup flow, clearing on successful registration (`Signup.razor` parity / `.gemini/instructions.md` *State & Input Protection*).
  - **`localStorage["fleetnexus_alpha_*"]`**: Preserve `fleetnexus_alpha_registered`, `fleetnexus_alpha_email`, and `fleetnexus_alpha_roadblock` in `LandingView` so returning unauthenticated visitors land directly on Step 4 ("Alpha Access Secured!") with a reset option (`Home.razor` parity).
- **Invariant `I-001` (Contact Minimum Points — `GAP-05`)**: Every contact must maintain at least **1 phone number** (Step 2) AND at least **1 postal address** with a 2-letter state code (Step 3) at all times; disable removing the last phone or last address row.
- **Invariant `I-002` (Vehicle Contact Requirement)**: Every vehicle must have at least 1 assigned contact; enforce in `VehicleDialog` validation (along with 50-state full-name-to-2-letter normalization) and preserve server error surfacing.
- **Invariant `I-005` (Sole-Assigned Contact Deletion Guard — `GAP-05`)**: `DELETE api/contacts/{id}` returns `409 Conflict` when a contact is the sole active assignee on one or more vehicles; surface the backend conflict `message` clearly in an accessible alert/dialog.
- **Contact Edit Assignment Preservation (`GAP-06` Bug Fix)**: When opening `ContactDialog` in edit mode (`GET api/contacts/{id}`), explicitly map `detail.VehicleAssignments` into `ContactUpsertRequest.vehicleAssignments` and pass `availableVehicles` (fixing a latent Blazor bug in `Inventory.razor` where editing a contact dropped existing vehicle assignments).
- **Invariant `INV-006` (Inline Creation Recursion Guard)**:
  - `VehicleDialog` can launch an inline `ContactDialog` (`isInlineMode = true`) to create a new driver on the fly while preserving the parent vehicle draft in memory.
  - `ContactDialog` (Step 5) can launch an inline `VehicleDialog` (`isInlineMode = true`) to create a new vehicle on the fly while preserving the parent contact draft in memory.
  - When `isInlineMode = true`, the nested dialog **must hide/disable** its own "+ Create New ..." trigger and **must not mount** the reciprocal dialog (preventing infinite component recursion).
- **Invariant `INV-009` (CDL Compliance Badges)**: `ReassignModal` fetches `GET api/contacts/{id}` on contact selection and renders CDL license expiration (`CDL Expired`, `CDL Expires Soon` ≤ 30 days, `CDL Valid`, or `No License On File`) compliance badges.
- **Heterogeneous Error Handling Parity (`GAP-05`)**: Normalize all **four** ASP.NET Core API error envelopes in `src/api/client.ts` — (1) `ValidationProblemDetails` `{ errors, title }`, (2) `{ message }`, (3) `AlphaController` `{ error }`, and (4) `CarriersController` `{ success: false, message }` — into a unified `ApiError` surfaced via `role="alert"` banners without crashing modals or losing user input.

### 5.4 Open UX & Testing Debt Resolved During Migration
Migrating to React lets us close existing backlog items tracked in `docs/ux/REGISTRY.md` and `docs/DEFERRED.md` cleanly at zero extra architectural cost:

| Tracking ID | Priority | Item | How v2 Resolves It |
| :--- | :---: | :--- | :--- |
| `A3-001` | P0 | `AuthInput` missing explicit `:focus-visible` style | Add explicit high-contrast `:focus-visible` ring token |
| `A3-002` | P1 | `AuthInput` error state uses color alone without border change | Apply error border color + icon + `aria-invalid` |
| `A3-003` | P2 | `AuthInput` missing `autocomplete` prop | Add `autoComplete` prop and wire on Login/Signup |
| `A3-004` | P1 | Error text `#ef4444` on white fails WCAG AA (3.93:1) | Use `--color-feedback-danger-text` (`#b91c1c`, danger-700 in `tokens.md`: **6.47:1** on `#FFFFFF` and **5.97:1** on `#F4F6F8`; note `#dc2626` is only 4.46:1 on `#F4F6F8` — `GAP-08`) |
| `M4-001` | P2 | `ContactDialog` 5 steps inlined in a single 996-line file | Decompose into `contact-dialog/Step*.tsx` child components |
| `M4-002` | P2 | Duplicate modal markup across `VehicleDialog` & `ContactDialog` | Extract shared accessible `BaseDialog.tsx` (focus trap, `aria-modal`, `Esc`) |
| `M4-003` | P1 | `NavMenu` toggle button missing `aria-label` | Add `aria-label="Toggle navigation"` and `aria-expanded` |
| `M4-004` | P2 | `MainLayout` suppresses `h1:focus` outline | Replace with `:focus-visible` |
| `DEFER-002` | High | No automated UI component tests (bUnit deferred) | Add **Vitest + React Testing Library** test suite covering forms, dialogs, and recursion guards |

---

## 6. Phased Execution Plan & Estimates

### Phase 0: Decisions, ADR Approval & Scaffold
**Estimate**: 0.5–1 day manual | 2–3 hrs AI-assisted
- Confirm decisions **D-01 through D-05**, promote `ADR-024` from `Proposed` to `Accepted`, sync `docs/ADR/` to mirror `app-fleet-nexus-net/docs/ADR/`, and run `.\scripts\validate-adr.ps1` (`GAP-09`).
- Update root `.gitignore` with path-scoped negations `!app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.development` and `!app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.production` (`GAP-01`).
- Initialize Vite + React + TypeScript project in `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/` and add `.github/workflows/ui-v2-ci.yml` (`GAP-09`).
- Configure ESLint, TypeScript strict mode, Vitest + React Testing Library, CSS Modules (`localsConvention: 'camelCase'`), and path aliases (`@/`).
- Create `appfleet-nexus-ui-v2/Dockerfile` (`node:22-alpine` with defaulted `ARG VITE_API_BASE_URL=https://fleet-nexus-net-api.onrender.com` and non-empty guard so an unpassed/empty build-arg never overrides `.env.production` with `""` → `nginx:alpine` with `EXPOSE 80`) and `appfleet-nexus-ui-v2/nginx.conf` (`GAP-01`).
- Copy static brand assets (`favicon.png`, `icon-192.png`, `images/*`), author `tokens.css` + global `app.css`, port Blazor scoped CSS (`MainLayout.razor.css`, `NavMenu.razor.css`, `Pages/Inventory.razor.css`) into **Vite CSS Modules** (`MainLayout.module.css`, `NavMenu.module.css`, `InventoryPage.module.css` — avoiding `.top-row` and Bootstrap 5.3 selector collisions, `GAP-02`), and enforce zero inline styles + `@media (prefers-reduced-motion)` & `@media (forced-colors: active)` (`GAP-08`).
- Add one-time Browser Cache Storage cleanup in `src/main.tsx` to purge legacy `blazor-resources-*` / `dotnet-resources-*` entries in `window.caches` (alongside a harmless Service Worker unregister safeguard) (`GAP-09`).
- Update CORS origins in `app-fleet-nexus-net/api/appfleet-nexus-api/Program.cs` to include `http://localhost:5173` and `http://localhost:4173`.
- **Exit Gate**: `npm run build`, `npm test`, and `docker build` all pass cleanly; app boots locally and hits `GET /api/health` (`GAP-05`) on local API.

### Phase 1: Core Plumbing, Auth & Application Shell
**Estimate**: 1–1.5 days manual | 3–4 hrs AI-assisted
- Implement `src/api/client.ts` (base URL from `import.meta.env.VITE_API_BASE_URL`, Bearer token injection, 4-shape error envelope normalizer, global `401` logout callback).
- Implement `src/auth/jwt.ts`, `AuthContext.tsx` (bidirectional PascalCase/camelCase `localStorage["auth_session"]` + `queryClient.clear()` on logout), `ProtectedRoute.tsx`, and `RouteFocusManager.tsx`.
- Implement `MainLayout.tsx` + `MainLayout.module.css` (authenticated-only sidebar), `NavMenu.tsx` + `NavMenu.module.css` (fixing `M4-003`, `M4-004`), and `NotFoundPage.tsx`.
- Implement `AuthInput.tsx` (fixing `A3-001`–`A3-004`), `LoginPage.tsx`, and 5-step `SignupPage.tsx` (ADR-018 + `sessionStorage["signup_state"]`).
- Write unit/component tests for JWT expiry, `AuthContext` PascalCase compatibility, `ProtectedRoute`, `LoginPage`, and `SignupPage`.
- **Exit Gate**: End-to-end signup, login, session reload persistence, logout, and unauthenticated route blocking work against the local API.

### Phase 2: Home (Landing & KPI Dashboard) & Optional Carriers
**Estimate**: 1–1.5 days manual | 2–4 hrs AI-assisted
- Implement `HomePage.tsx` state-aware root switch (ADR-019).
- Implement `LandingView.tsx` (product intro, demo access CTA, 4-step Alpha Roadblock waitlist posting to `api/alpha/register` + `localStorage["fleetnexus_alpha_*"]` persistence).
- Implement `DashboardView.tsx` (fetches `api/dashboard/kpis`, renders Inventory, Maintenance, Fuel, Registration, and Driver KPI cards with loading/error/retry states and zero inline styles).
- *(Optional per D-04)* Implement `CarriersPage.tsx` (`GET api/carriers/top`).
- Write component tests for both authenticated and unauthenticated `/` states and Alpha waitlist validation.
- **Exit Gate**: Visual & functional parity on `/` in both states, verified on desktop and mobile viewports.

### Phase 3: Inventory Workspace & Complex Interactive Dialogs
**Estimate**: 2.5–3.5 days manual | 6–9 hrs AI-assisted
- Build shared `BaseDialog.tsx` (accessible modal shell with `role="dialog"`, `aria-modal="true"`, stacked focus trap, backdrop, Escape handling, submitting lock) and `ConfirmDialog.tsx` (destructive delete confirmation + `409 Conflict` `I-005` alert display).
- Build `InventoryPage.tsx` + `InventoryPage.module.css` with WAI-ARIA APG keyboard tabs (`VehiclesTab.tsx` & `ContactsTab.tsx`, ADR-020), search/filter controls, KPI summary strip (`api/contacts/summary`), and `ConfirmDialog` delete flows.
- Build `VehicleDialog.tsx` (create/edit vehicle, driver selection, garage address, 50-state normalizer, `I-002` validation, inline contact creation with `isInlineMode` guard).
- Build `ReassignModal.tsx` (Replace Primary vs. Add Co-Driver radio cards, contact picker, live `GET api/contacts/{id}` fetch for `INV-009` CDL compliance badges, `POST api/vehicles/{id}/reassign`).
- Build modular 5-step `ContactDialog` (`StepIdentity`, `StepPhones`, `StepAddressEmail`, `StepCompliance`, `StepReview`) with per-step validation (`I-001`), dynamic add/remove contact point rows, preserved `vehicleAssignments` on edit (`GAP-06`), and inline vehicle creation inside Step 5 (`INV-006`).
- Write Vitest + RTL tests covering:
  - `ContactDialog` 5-step validation, `I-001` guards, & `GAP-06` edit preservation.
  - `INV-006` recursion guard (inline dialog cannot spawn a third nested dialog).
  - `INV-009` CDL expired/expiring/valid badge rendering in `ReassignModal`.
  - `VehicleDialog` create/edit & `I-002` validation, plus `I-005` `409 Conflict` contact delete handling.
- **Exit Gate**: Full CRUD for Vehicles and Contacts, quick reassignment, and inline entity creation pass automated tests and manual QA against local API.

### Phase 4: Verification, Accessibility & Documentation Sync
**Estimate**: 0.5–1 day manual | 2–3 hrs AI-assisted
- Run full test suite (`npm test`), TypeScript typecheck (`tsc --noEmit`), production bundle build (`npm run build`), and local Docker container test (`docker build` + `docker run`).
- Run keyboard navigation and WCAG AA accessibility pass across all routes and modals.
- Compare side-by-side against `appfleet-nexus-ui` (Blazor) on desktop & mobile viewports for every route.

### Phase 5: Staging Preview, Cutover & Post-Soak Cleanup
**Estimate**: 0.5–1 day manual | 1–2 hrs AI-assisted
- Deploy `appfleet-nexus-ui-v2` to a **temporary staging Render service** (or preview URL) connected to the production API (temporarily add staging origin to API CORS).
- Smoke-test all flows in production environment (auth, dashboard KPIs, inventory CRUD, inline creation, deep-link refresh like `/inventory` returning `200`, hard refresh).
- Execute production cutover (Section 7).
- Observe for a **1–2 week soak period** with `appfleet-nexus-ui` kept untouched as rollback.
- After soak period passes with zero regressions, complete decommission checklist (Section 7.4).

### Total Estimated Effort
- **Manual engineering**: **6–9 days** (assuming D-01 = reuse Bootstrap 5.3 + ported tokens/CSS Modules, inclusive of `GAP-07`–`GAP-09` WCAG AA, APG keyboard, zero-inline-styles, and CI scope)
- **AI-assisted (with human review & QA)**: **15–26 hours (~2.5–3.5 focused days)**

---

## 7. Deployment, Cutover & Rollback Runbook

### 7.1 Nginx Caching Configuration (Preventing Blazor Cache Traps)
Returning users who previously loaded the Blazor WASM app may have stale cached files (previously encountered in `render_migration_reference.md` Issue #3). Configure `appfleet-nexus-ui-v2/nginx.conf` explicitly:

```nginx
events { }
http {
    include mime.types;
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;

    server {
        listen 80;
        root /usr/share/nginx/html;
        index index.html;

        # Never cache index.html so browser always picks up new deploys / cutover immediately
        location = /index.html {
            add_header Cache-Control "no-store, no-cache, must-revalidate";
        }

        # Vite fingerprints files in /assets/ — safe to cache aggressively
        location /assets/ {
            add_header Cache-Control "public, max-age=31536000, immutable";
        }

        # SPA client-side routing fallback
        location / {
            try_files $uri $uri/ /index.html;
        }
    }
}
```

### 7.2 Production Cutover Steps
1. Verify staging preview of `appfleet-nexus-ui-v2` passes full smoke test (login, refresh on `/inventory`, create/edit/delete vehicle & contact, reassign modal, logout).
2. Confirm `VITE_API_BASE_URL` in production build points to the production Render API URL.
3. In Render Dashboard:
   - **Option A (In-Place Service Switch)**: Update the existing UI Web Service's **Root Directory** from `app-fleet-nexus-net/ui` to `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2` (and Dockerfile Path to `./Dockerfile`), then trigger a manual deploy.
   - **Option B (Blue/Green Service Swap — Zero Downtime)**: Keep the new v2 Render service running, remove `fleetnexus.io` / `www.fleetnexus.io` from the old Blazor service, and attach them to the v2 service (DNS A/CNAME records at Hostinger remain unchanged per `render_migration_reference.md` Issue #4).
4. Verify live site in both normal and incognito browser sessions (confirm no Blazor `_framework/` 404s, verify API calls succeed with zero CORS errors).
5. Remove any temporary staging preview URL from API `Program.cs` CORS origins.

### 7.3 Instant Rollback Procedure
If any blocking issue surfaces after cutover:
- **If Option A was used**: Change Render UI service Root Directory back to `app-fleet-nexus-net/ui` and redeploy (~2–3 min).
- **If Option B was used**: Re-attach `fleetnexus.io` / `www.fleetnexus.io` back to the legacy Blazor Render service (~1 min).
- Because the backend API and database are untouched, **zero data migration rollback is needed**.

### 7.4 Post-Soak Decommission & Governance Sync (After 1–2 Weeks Stable)
Only after `appfleet-nexus-ui-v2` is proven stable in production:
1. Archive or delete `app-fleet-nexus-net/ui/appfleet-nexus-ui/`, `app-fleet-nexus-net/ui/Dockerfile`, and `app-fleet-nexus-net/ui/nginx.conf`.
2. Update project governance and documentation:
   - `.gemini/instructions.md` — update frontend stack from Blazor WASM to React + TypeScript + Vite.
   - `.agents/rules/blazor-wasm-best-practices.md` — replace with React/TypeScript best-practices rule.
   - `.agents/skills/ux-engineer/SKILL.md` & `docs/ux/REGISTRY.md` — update component paths and framework metadata to `appfleet-nexus-ui-v2`.
   - `docs/infrastructure_architecture.md` & `docs/ADR/ADR-021-cloud-infrastructure-topology.md` — update frontend container/static build notes.
   - `docs/DEFERRED.md` — mark `DEFER-002` as `DELIVERED` (superseded by Vitest + React Testing Library suite).
   - Remove legacy Blazor localhost ports (`5297`, `7154`) from `Program.cs` CORS policy if no longer used.
   - Re-sync `docs/ADR/` to `app-fleet-nexus-net/docs/ADR/` and verify `.\scripts\validate-adr.ps1` passes.

---

## 8. Architecture & Codebase Audit Log (Critical Steps Added During Review)

A line-by-line review of `appfleet-nexus-ui`, `appfleet-nexus-api`, `.gitignore`, Docker/Nginx configs, and UX/ADR governance skills identified **nine gaps** that have been incorporated into Sections 2–7 above and expanded in [react-ui-v2-implementation-plan.md](react-ui-v2-implementation-plan.md):

| Gap ID | Severity | Finding | Resolution Added to Plan |
| :--- | :---: | :--- | :--- |
| **`GAP-01`** | **Critical** | Root `.gitignore` ignores `.env.*` (`!.env.example` only), silently blocking `.env.development` and `.env.production` from Git; also, an uninitialized Docker `ARG` + `ENV VITE_API_BASE_URL=$VITE_API_BASE_URL` sets `""` and clobbers `.env.production` at Vite build time. | Scope `.gitignore` negations strictly to `!app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.{development,production}`, commit `.env.production`, and set `ARG VITE_API_BASE_URL=https://fleet-nexus-net-api.onrender.com` with a non-empty guard in `Dockerfile`. |
| **`GAP-02`** | **Critical** | Plan only copied `wwwroot/css/app.css`, omitting **443 LOC** of Blazor CSS isolation compiled into `appfleet-nexus-ui.styles.css` (`MainLayout.razor.css`, `NavMenu.razor.css`, `Pages/Inventory.razor.css`); dropping generic selectors (`.top-row`, `.nav-item`, `.collapse`) globally would collide across components and Bootstrap 5.3. | Port all three `.razor.css` files as **Vite CSS Modules** (`MainLayout.module.css`, `NavMenu.module.css`, `InventoryPage.module.css`), preserving true component-level style isolation with `::deep` removed. |
| **`GAP-03`** | **Critical** | Blazor's `CustomAuthenticationStateProvider` serializes `localStorage["auth_session"]` in **PascalCase** (`AccessToken`, `RefreshToken`, `Email`, `UserId`) and deserializes case-sensitively; plan also omitted `sessionStorage["signup_state"]`, `localStorage["fleetnexus_alpha_*"]`, and actual Signup step order (`Email` first). | Read both PascalCase/camelCase and write PascalCase to `auth_session` (ensuring cutover + Instant Rollback compatibility); preserve `signup_state` and `fleetnexus_alpha_*` storage contracts and exact step sequence. |
| **`GAP-04`** | **High** | `D-03` proposed `openapi-typescript` from `/openapi/v1.json`, but 14/16 API controller actions return untyped `IActionResult` without `[ProducesResponseType]`, yielding empty OpenAPI response schemas (and `MapOpenApi()` is dev-only). | Author strict 1:1 TypeScript DTOs + Zod validation schemas in `src/types/` & `src/schemas/` (handling `DateOnly` `"YYYY-MM-DD"` strings) without requiring controller edits. |
| **`GAP-05`** | **High** | Phase 0 tested `GET /health` instead of actual `GET /api/health`; API uses **4 distinct error shapes** (`{ errors }`, `{ message }`, `{ error }` in `AlphaController`, `{ success, message }` in `CarriersController`); invariants `I-001` (≥1 phone & ≥1 address) and `I-005` (`409 Conflict` when deleting sole vehicle contact) were omitted. | Fix health route to `/api/health`; build unified 4-shape error parser in `src/api/client.ts`; enforce `I-001` and `I-005` in UI + tests. |
| **`GAP-06`** | **High** | Section 4 listed 6 step files for 5-step `ContactDialog` (Vehicle Assignments actually live inside Step 5 Review), and Blazor `Inventory.razor` had a latent bug dropping `detail.VehicleAssignments` on Contact Edit. | Match actual 5-step hierarchy (`StepReview.tsx` hosts Notes + Summary + Vehicle Assignments + inline Vehicle trigger) and preserve `detail.VehicleAssignments` on Contact Edit. |
| **`GAP-07`** | **Medium** | Left sidebar (`NavMenu`) renders **only when authenticated** in `MainLayout.razor`; `NavMenu` links to `/carriers` (404 risk if `D-04` retires it); Blazor `<PageTitle>` and `<FocusOnNavigate Selector="h1" />` have no automatic React Router equivalent. | Render sidebar only when authenticated; conditionally omit `/carriers` nav item per `D-04`; add `RouteFocusManager.tsx` for `document.title` and accessible `h1` focus on navigation. |
| **`GAP-08`** | **Medium** | Proposed `#dc2626` for `A3-004` fails WCAG 2.2 SC 1.4.3 AA on `--brand-bg-gray` `#F4F6F8` (`4.46:1` < `4.5:1`); `.gemini/instructions.md` & `ux-engineer` also require zero inline styles, `prefers-reduced-motion`, `forced-colors`, APG keyboard tabs, and non-blocking confirmation dialogs. | Use `#b91c1c` (`--color-danger-700` from `tokens.md`: `5.97:1` on `#F4F6F8`, `6.47:1` on `#FFFFFF`), eliminate inline styles, add motion/high-contrast media queries, APG `tablist` keyboard support, and `ConfirmDialog.tsx`. |
| **`GAP-09`** | **Medium** | Missing frontend CI verification workflow, returning browsers retain cached Blazor WASM assemblies in **Browser Cache Storage (`blazor-resources-*`)** (`render_migration_reference.md` Issue #3), and dual-directory ADR mirror sync (`app-fleet-nexus-net/docs/ADR/` + `validate-adr.ps1`) was omitted. | Purge `blazor-resources-*` / `dotnet-resources-*` entries from `window.caches` on boot in `main.tsx` (plus SW unregister safeguard), add `.github/workflows/ui-v2-ci.yml`, and include ADR mirror sync + `.\scripts\validate-adr.ps1` in Phase 0 & Phase 5 gates. |
