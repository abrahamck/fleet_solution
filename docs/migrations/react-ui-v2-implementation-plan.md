# Implementation Plan: FleetNexus React + TypeScript SPA (`appfleet-nexus-ui-v2`)

> **Status**: `DRAFT` — Ready for Decision Sign-Off (`D-01`–`D-05`) & Execution  
> **Strategy & Audit Reference**: [`react-ui-v2-migration-plan.md`](react-ui-v2-migration-plan.md) (Includes `GAP-01`–`GAP-09` Audit Amendments)  
> **Governing Proposal**: [`ADR-024: React + TypeScript SPA Frontend Migration`](../ADR/ADR-024-react-spa-frontend-migration.md) (`Proposed` → Promote to `Accepted` in `TASK-001`)  
> **Active ADRs Enforced**: [ADR-002](../ADR/ADR-002-api-centric-auth-orchestration.md), [ADR-005](../ADR/ADR-005-stateless-jwt-validation.md), [ADR-012](../ADR/ADR-012-fmcsa-census-dataset-isolation.md), [ADR-015](../ADR/ADR-015-dashboard-kpi-inmemory-caching.md), [ADR-016](../ADR/ADR-016-demo-tenant-on-demand-seeding.md), [ADR-018](../ADR/ADR-018-multi-step-input-wizard-ux-pattern.md), [ADR-019](../ADR/ADR-019-state-aware-root-routing.md), [ADR-020](../ADR/ADR-020-unified-inventory-workspace.md), [ADR-021](../ADR/ADR-021-cloud-infrastructure-topology.md), [ADR-022](../ADR/ADR-022-vehicle-contact-many-to-many-join-entity.md), [ADR-023](../ADR/ADR-023-polymorphic-contact-point-entity.md)  
> **Created**: 2026-12-23  
> **Target Directory**: `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/`  
> **Untouched Rollback Target**: `app-fleet-nexus-net/ui/appfleet-nexus-ui/`

---

## 1. Definition of Ready (DoR) & Recommended Decision Baseline

### 1.1 Pre-Execution Decision Baseline (`D-01`–`D-05`)
This implementation plan is authored against the **recommended baseline** below. Confirm (or override) these five choices at Gate Sign-Off before executing `TASK-001`:

| ID | Decision | Baseline Specified in This Plan | Rationale |
| :--- | :--- | :--- | :--- |
| **D-01** | **Styling & CSS** | **Bootstrap 5.3.3 + Bootstrap Icons 1.11.3 + ported FleetNexus CSS tokens (`tokens.css`, `app.css`) + Vite CSS Modules** (`MainLayout.module.css`, `NavMenu.module.css`, `InventoryPage.module.css`) | Preserves 1:1 visual parity, true component scoping (`GAP-02`), and existing OKLCH token architecture (`docs/ux/references/tokens.md`) without a +40–60% Tailwind rewrite tax. |
| **D-02** | **Data Fetching & Forms** | **TanStack Query v5** + **React Hook Form v7 + Zod v3** | Eliminates manual loading/race-condition boilerplate, centralizes cache invalidation across modals, and cleanly models multi-step wizard validation. |
| **D-03** | **API Type Strategy** | **Strict 1:1 TypeScript DTOs (`src/types/`) + Zod schemas (`src/schemas/`)** | Avoids backend controller churn required by `openapi-typescript` (`GAP-04`: 14/16 C# endpoints currently return untyped `IActionResult` without `[ProducesResponseType]`). |
| **D-04** | **Legacy `/carriers` Page** | **Retire `/carriers`** and remove `Top Carriers` from `NavMenu.tsx` (`GAP-07`) | Per `ADR-012`, FMCSA census was an isolated learning experiment outside multi-tenancy. *(If desired, a standalone optional sub-task is noted in Appendix A.)* |
| **D-05** | **Render Production Hosting** | **Self-contained Docker Web Service** (`node:22-alpine` → `nginx:alpine`, `EXPOSE 80`) inside `appfleet-nexus-ui-v2/` | Mirrors current Render Docker Web Service topology (`render_migration_reference.md`) and supports custom Nginx `Cache-Control` headers (`Section 7.1`). |

### 1.2 DoR Verification Checklist
- [x] Existing Blazor UI (`appfleet-nexus-ui`) and .NET 10 Web API (`appfleet-nexus-api`) audited line-by-line for hidden contracts (`GAP-01`–`GAP-09`).
- [x] Zero database schema, EF Core migration, or security middleware changes required.
- [x] All domain invariants (`I-001`, `I-002`, `I-005`, `INV-006`, `INV-009`), accessibility findings (`A3-001`–`M4-004`), and testing debt (`DEFER-002`) mapped to concrete files and automated tests.
- [ ] Human sign-off on `D-01`–`D-05` and promotion of `ADR-024` to `Accepted`.

---

## 2. Technical Scope & Layer-by-Layer Change Inventory

### 2.1 Repository Root, Governance & Backend API Changes

Only **three** areas outside `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/` are touched during build-out (leaving `appfleet-nexus-ui/` 100% untouched):

```text
fleet_solution/
├── .gitignore                                                      # [MODIFY] Add path-scoped negations for appfleet-nexus-ui-v2/.env.{development,production} (GAP-01)
├── .github/
│   └── workflows/
│       └── ui-v2-ci.yml                                            # [NEW] Typecheck, ESLint, Vitest, Vite build & Docker build verification (GAP-09)
├── docs/ADR/
│   └── ADR-024-react-spa-frontend-migration.md                     # [MODIFY] Promote Status: Proposed -> Accepted upon sign-off
├── app-fleet-nexus-net/docs/ADR/                                   # [SYNC] Mirror docs/ADR/* (adds missing ADR-022, ADR-023, ADR-024) (GAP-09)
└── app-fleet-nexus-net/api/appfleet-nexus-api/
    └── Program.cs                                                  # [MODIFY] Add http://localhost:5173 and http://localhost:4173 to CORS origins
```

#### Exact Specification:
1. **Root [`.gitignore`](file:///c:/Learn/fleet_solution/.gitignore#L78-L81) (`GAP-01`)**:
   - Keep `.env`, `.env.*`, `.env.local`, and `.env.*.local` ignored across the rest of the repository so backend or script secrets can never be accidentally committed.
   - Add **path-scoped** negations strictly for the React v2 folder:
     ```gitignore
     !app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.development
     !app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.production
     ```
2. **Backend [`Program.cs`](file:///c:/Learn/fleet_solution/app-fleet-nexus-net/api/appfleet-nexus-api/Program.cs#L33-L47) CORS Policy**:
   - Append `"http://localhost:5173"` (Vite dev server) and `"http://localhost:4173"` (Vite preview server) to `WithOrigins(...)` in the existing `"AllowBlazor"` policy while retaining all production and legacy Blazor origins (`https://fleetnexus.io`, `https://www.fleetnexus.io`, `https://localhost:7001`, `http://localhost:5297`, `https://localhost:7154`).
3. **ADR Governance Sync (`GAP-09`)**:
   - Promote `docs/ADR/ADR-024-react-spa-frontend-migration.md` and `docs/ADR/README.md` status from `Proposed` to `Accepted`.
   - Sync `docs/ADR/*` into `app-fleet-nexus-net/docs/ADR/` (reconciling missing `ADR-022`, `ADR-023`, and `ADR-024` entries) and validate via `.\scripts\validate-adr.ps1`.
4. **CI Workflow (`.github/workflows/ui-v2-ci.yml` — `GAP-09`)**:
   - Triggers on push/PR touching `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/**`.
   - Runs `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:run`, and `npm run build` on Node 22.

---

### 2.2 Project Scaffold, Toolchain & Container Pipeline (`appfleet-nexus-ui-v2/`)

```text
app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/
├── Dockerfile                      # [NEW] Multi-stage node:22-alpine -> nginx:alpine with ARG VITE_API_BASE_URL & EXPOSE 80
├── .dockerignore                   # [NEW] Excludes node_modules, dist, coverage, .git
├── nginx.conf                      # [NEW] SPA fallback + index.html no-store + /assets/ immutable + security headers
├── package.json                    # [NEW] React 19, RR7, TanStack Query v5, RHF v7, Zod v3, Vitest, RTL, MSW
├── tsconfig.json                   # [NEW] Composite references
├── tsconfig.app.json               # [NEW] Strict TS config + "@/*": ["./src/*"] path alias
├── tsconfig.node.json              # [NEW] Vite/Vitest config typechecking
├── eslint.config.js                # [NEW] Flat config with typescript-eslint, react-hooks, react-refresh, jsx-a11y
├── vite.config.ts                  # [NEW] React plugin, "@" alias, CSS Modules (localsConvention: 'camelCase'), port 5173, preview 4173
├── vitest.config.ts                # [NEW] jsdom environment, globals: false, setupFiles: ./src/test/setup.ts
├── index.html                      # [NEW] Inter font, Bootstrap 5.3.3 CSS CDN, Bootstrap Icons 1.11.3 CDN, favicon.png
├── .env.development                # [NEW] VITE_API_BASE_URL=http://localhost:5067
├── .env.production                 # [NEW] VITE_API_BASE_URL=https://fleet-nexus-net-api.onrender.com
└── public/
    ├── favicon.png                 # [COPY] From appfleet-nexus-ui/wwwroot/favicon.png
    ├── icon-192.png                # [COPY] From appfleet-nexus-ui/wwwroot/icon-192.png
    └── images/
        ├── logo.png                # [COPY] From appfleet-nexus-ui/wwwroot/images/logo.png
        ├── logo2.png               # [COPY] From appfleet-nexus-ui/wwwroot/images/logo2.png
        └── logo_name.png           # [COPY] From appfleet-nexus-ui/wwwroot/images/logo_name.png
```

#### Key Build & Container Contracts:
- **`package.json` Scripts**:
  - `"dev": "vite --port 5173 --strictPort"`
  - `"build": "tsc -b && vite build"`
  - `"preview": "vite preview --port 4173 --strictPort"`
  - `"typecheck": "tsc --noEmit"`
  - `"lint": "eslint ."`
  - `"test": "vitest"`
  - `"test:run": "vitest run"`
  - `"verify": "npm run typecheck && npm run lint && npm run test:run && npm run build"`
- **Core Dependencies**:
  - Runtime: `react`, `react-dom`, `react-router-dom` (`^7`), `@tanstack/react-query` (`^5`), `react-hook-form` (`^7`), `@hookform/resolvers`, `zod` (`^3`).
  - Dev / Test: `typescript` (`~5.7`), `vite` (`^6`), `@vitejs/plugin-react`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `msw` (`^2`), `eslint`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react-hooks`.
- **`Dockerfile` (`GAP-01` Build-Arg Safety — Preventing Empty `ENV` From Clobbering `.env.production`)**:
  > **Subtle Trap**: Declaring `ARG VITE_API_BASE_URL` followed by `ENV VITE_API_BASE_URL=$VITE_API_BASE_URL` without a default (or passing an empty `--build-arg`) sets `VITE_API_BASE_URL=""` in the shell environment, which takes precedence over `.env.production` in Vite and bakes an empty string into the production bundle. Always provide the production default on `ARG` **and** guard `npm run build` so `.env.production` is only overridden when `VITE_API_BASE_URL` is non-empty:
  ```dockerfile
  FROM node:22-alpine AS build
  WORKDIR /app
  COPY package.json package-lock.json ./
  RUN npm ci
  COPY . .
  ARG VITE_API_BASE_URL=https://fleet-nexus-net-api.onrender.com
  RUN if [ -n "$VITE_API_BASE_URL" ]; then VITE_API_BASE_URL="$VITE_API_BASE_URL" npm run build; else npm run build; fi

  FROM nginx:alpine AS final
  WORKDIR /usr/share/nginx/html
  RUN rm -rf ./*
  COPY --from=build /app/dist .
  COPY nginx.conf /etc/nginx/nginx.conf
  EXPOSE 80
  CMD ["nginx", "-g", "daemon off;"]
  ```
- **`nginx.conf` (Cache-Trap Prevention & Security Headers)**:
  - `location = /index.html`: `Cache-Control: "no-store, no-cache, must-revalidate"` so browsers switching from Blazor WASM immediately fetch the React entry document.
  - `location /assets/`: `Cache-Control: "public, max-age=31536000, immutable"` for Vite content-hashed JS/CSS bundles.
  - `location /`: `try_files $uri $uri/ /index.html;` for deep-link SPA routes (`/login`, `/signup`, `/inventory`).
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`) repeated in each `location` block that uses `add_header` (since Nginx child `add_header` blocks override parent-level `add_header` directives).
- **Startup Legacy Blazor Cache Storage Cleanup (`src/main.tsx` — `GAP-09`)**:
  - Standard (non-PWA) Blazor WebAssembly caches `.wasm`/Webcil assemblies in the browser **Cache Storage API (`window.caches`)** under `blazor-resources-*` (and `dotnet-resources-*`) keys rather than registering a `service-worker.js`.
  - On boot in `src/main.tsx`, run a lightweight, feature-detected async cleanup (`if ('caches' in window)`) that deletes any `caches.keys()` entry starting with `blazor-resources-` or `dotnet-resources-` (alongside a harmless `navigator.serviceWorker?.getRegistrations()` unregister safeguard), purging stale pre-migration Blazor artifacts and reclaiming megabytes of browser storage.

---

### 2.3 Styling, Design Tokens & Vite CSS Modules — Resolving `GAP-02` & `GAP-08`

```text
src/
├── styles/
│   ├── tokens.css                          # [NEW] Tier 1 OKLCH primitives + Tier 2 semantic tokens + Tier 3 component tokens (tokens.md)
│   └── app.css                             # [NEW] Global resets, auth cards, wizard steppers, dashboard KPI grid, enterprise modal system, zero-inline-style utilities
├── layout/
│   ├── MainLayout.module.css               # [NEW] Ported from Layout/MainLayout.razor.css (86 LOC) — scoped via Vite CSS Modules
│   └── NavMenu.module.css                  # [NEW] Ported from Layout/NavMenu.razor.css (104 LOC) — scoped via Vite CSS Modules
└── features/inventory/
    └── InventoryPage.module.css            # [NEW] Ported from Pages/Inventory.razor.css (253 LOC) — shared by InventoryPage, VehiclesTab & ContactsTab
```

#### Specific CSS & Accessibility Remediations:
1. **True Component Isolation via Vite CSS Modules (`GAP-02`)**:
   - Blazor's `.razor.css` files relied on generated `b-xxxx` attribute selectors so generic class names (`.page`, `.top-row` defined differently in *both* `MainLayout.razor.css` and `NavMenu.razor.css`, `.nav-item`, `.collapse`, `.navbar-toggler`, `.bi`) never collided with one another or with Bootstrap 5.3 / Bootstrap Icons.
   - Porting them as co-located `*.module.css` files (with `css.modules.localsConvention = 'camelCase'` in `vite.config.ts`) preserves exact component scoping with zero extra tooling:
     - Strip Blazor `::deep` combinators; in `NavMenu.tsx`, apply module-scoped active link styles directly via React Router v7 `<NavLink className={({ isActive }) => isActive ? `${styles.navLink} ${styles.active}` : styles.navLink}>`.
     - Import `InventoryPage.module.css` into `InventoryPage.tsx`, `VehiclesTab.tsx`, and `ContactsTab.tsx` so inventory tab, badge, KPI strip, and mobile card rules remain strictly encapsulated within the `inventory` feature.
   - Preserve all 3 responsive breakpoints (`641px` desktop sticky 250px sidebar, `768px` table-to-mobile-card transformation in `.mobile-card-list` / `.table-responsive`, and `1280px` max-width containers).
2. **UX Backlog & WCAG 2.2 AA Fixes (`GAP-08`)**:
   - **`A3-001` & `M4-004` (`:focus-visible`)**: Replace `h1:focus { outline: none }` and `.auth-input:focus { outline: none }` with explicit `:focus-visible` rules (`outline: 2px solid var(--color-border-focus); outline-offset: 2px; box-shadow: 0 0 0 4px var(--color-focus-ring);`), suppressing outlines only on `h1:focus:not(:focus-visible)` when headings are programmatically focused after route navigation.
   - **`A3-002` (Non-Color Error Cue)**: Add `.auth-input-error` (`border-color: var(--color-feedback-danger-text); background-color: var(--color-feedback-danger-bg);`) paired with an inline `bi-exclamation-circle-fill` error icon next to `.auth-validation-msg` so error state never relies on color alone (`[WCAG SC 1.4.1]`).
   - **`A3-004` (Error Text Contrast)**: Set `.auth-validation-msg` and `.form-error-msg` color to `var(--color-feedback-danger-text)` (`#b91c1c` / `--color-danger-700`), achieving **6.47:1** on `#FFFFFF` and **5.97:1** on `#F4F6F8` (`[WCAG SC 1.4.3]`).
   - **Zero Inline Styles (`.gemini/instructions.md`)**: Replace all Blazor inline `style="..."` attributes with semantic CSS classes:
     - `.accent-purple`, `.text-purple`, `.bg-purple-light` (`#a855f7`) and `.accent-teal`, `.text-teal`, `.bg-teal-light`, `.badge-teal-light` (`#06b6d4`) for Registration and Drivers KPI tiles.
     - `.avatar-circle-sm` (`28px`), `.avatar-circle-md` (`32px`), `.max-w-400`, `.max-w-500`, `.max-w-600`, `.max-w-700`, `.max-w-800`, `.truncate-160`, `.truncate-180`, `.landing-logo` (`height: 64px` + drop-shadow).
     - Dynamic wizard progress bar width (`.wizard-track-progress[data-step="1..5"]` mapped to `0%`, `25%`, `50%`, `75%`, `100%`) — eliminating inline `style="width: ...%"`!
   - **Motion & High-Contrast Media Queries (`states-and-a11y.md`)**:
     - Wrap keyframe animations (`fadeIn`, `slideDown`, `float`, `badge-pulse`, `modalContentPopIn`, hover transforms) in `@media (prefers-reduced-motion: no-preference)`.
     - Add `@media (forced-colors: active)` fallbacks (`ButtonText` focus rings, `Canvas` solid card backgrounds, `Highlight` active step dots).

---

### 2.4 TypeScript Contracts, State Normalizer & Zod Schemas (`src/types/`, `src/schemas/`, `src/utils/`)

```text
src/
├── types/
│   ├── api.types.ts            # [NEW] ApiError, ValidationProblemDetails, HealthResponse
│   ├── auth.types.ts           # [NEW] LoginRequest, SignupRequest, AuthResponse, AuthSession, StoredUserSessionPascal
│   ├── alpha.types.ts          # [NEW] RegisterAlphaRequest, RegisterAlphaResponse, RoadblockOption
│   ├── dashboard.types.ts      # [NEW] DashboardKpiDto, VehicleKpiDto, MaintenanceKpiDto, FuelKpiDto, RegistrationKpiDto, DriverKpiDto
│   ├── vehicle.types.ts        # [NEW] VehicleDto, VehicleUpsertRequest, ReassignVehicleRequest, ReassignMode, VehicleStatus, VehicleType
│   └── contact.types.ts        # [NEW] ContactSummaryDto, ContactDetailDto, ContactUpsertRequest, ContactPhoneDto, ContactEmailDto, ContactAddressDto, VehicleContactAssignmentDto, ContactKpiDto
├── schemas/
│   ├── auth.schema.ts          # [NEW] loginSchema, signupStepSchemas (Steps 1–5) + full signupSchema (password confirm refine)
│   ├── alpha.schema.ts         # [NEW] alphaStep2Schema (≥1 roadblock + custom required if "Other"), alphaStep3Schema (business email)
│   ├── vehicle.schema.ts       # [NEW] vehicleSchema (UnitNumber ≤50 req, Year 1900–2100, LicenseState 2-char, AssignedContacts.min(1) I-002, conditional garage address completion)
│   └── contact.schema.ts       # [NEW] contactStep1Schema..contactStep4Schema + contactUpsertSchema (Phones.min(1) & Addresses.min(1) I-001, 2-letter state codes, YYYY-MM-DD optional dates)
└── utils/
    ├── usStates.ts             # [NEW] 50 US states + DC full-name-to-2-letter normalizer (ported from VehicleDialog.razor StateNameToAbbr)
    └── formatters.ts           # [NEW] getInitials(), formatContactType(), formatCurrency(), formatLocalDateTime(), getCdlComplianceStatus()
```

#### Critical Data Contract Rules (`GAP-04`, `GAP-05`, `GAP-06`):
- **`DateOnly` Serialization**: Backend C# `DateOnly?` (`LicenseExpirationDate`, `MedicalCertExpirationDate`) serializes over JSON as ISO date string `"YYYY-MM-DD" | null` (never a full ISO timestamp). Compare against local/UTC `"YYYY-MM-DD"` date strings without timezone shift bugs!
- **GUID Creation Semantics**:
  - New `VehicleUpsertRequest` (`POST /api/vehicles`) omits `id` (backend generates `Guid`); `PUT /api/vehicles/{id}` passes `id` in the URL. Note `POST /api/vehicles` returns `201 Created` with `{ id: string }` (not the full `VehicleDetailDto`), matching `VehiclesController.cs` line 292!
  - New `ContactUpsertRequest` (`POST /api/contacts`) returns `201 Created` with full `ContactDetailDto`.
  - Blank optional emails added in `ContactDialog` Step 3 are trimmed/filtered out prior to submit, and state abbreviations are normalized via `normalizeUsState()` (`"Texas"` → `"TX"`, `"tx"` → `"TX"`).

---

### 2.5 HTTP Client, Error Normalizer & TanStack Query Layer (`src/api/`)

```text
src/api/
├── client.ts               # [NEW] Fetch wrapper, Bearer token provider, 401 listener, 4-shape error parser (GAP-05)
├── queryKeys.ts            # [NEW] Type-safe QueryKey factory (dashboard, vehicles, contacts)
├── health.api.ts           # [NEW] GET /api/health (GAP-05)
├── auth.api.ts             # [NEW] POST /api/auth/login, POST /api/auth/signup, POST /api/auth/logout
├── alpha.api.ts            # [NEW] POST /api/alpha/register
├── dashboard.api.ts        # [NEW] GET /api/dashboard/kpis + useDashboardKpisQuery
├── vehicles.api.ts         # [NEW] CRUD + POST /api/vehicles/{id}/reassign + TanStack Query hooks
└── contacts.api.ts         # [NEW] CRUD + GET /api/contacts/summary + TanStack Query hooks
```

#### Unified Error Envelope Normalizer (`src/api/client.ts` — `GAP-05`):
Every non-2xx HTTP response is parsed into a typed `ApiError(status, message, fieldErrors?)` supporting all **four** backend error formats:
1. **ASP.NET Core `ValidationProblemDetails`** (`{ errors: Record<string, string[]>, title?: string }`): Joins all non-empty field messages into `message` and preserves `fieldErrors`.
2. **Standard Domain Error** (`{ message: string }`): Extracts `message` (covers `AuthController`, `VehiclesController`, and `ContactsController` `400`, `404`, `409 Conflict` for `I-005`, and `500`).
3. **Alpha Waitlist Error** (`{ error: string }`): Extracts `error` (`AlphaController` `400`/`500`).
4. **Envelope Error / Fallback** (`{ success: false, message: string }` or non-JSON body): Extracts `message` or falls back to status-appropriate user message.
- **Global `401 Unauthorized` Interceptor**: For authenticated endpoints (excluding `/api/auth/login` and `/api/auth/signup`), a `401` response invokes the registered `onUnauthorized()` callback in `AuthContext`, clearing expired credentials cleanly.
- **Cross-Module Cache Invalidation (`ADR-015`)**: Mutations on `vehicles` or `contacts` automatically invalidate `queryKeys.vehicles.all`, `queryKeys.contacts.all`, `queryKeys.contacts.summary`, and `queryKeys.dashboard.kpis` so client state stays synchronized with backend `IMemoryCache` eviction.

---

### 2.6 Authentication, Storage Compatibility & Routing (`src/auth/` & `src/App.tsx`)

```text
src/auth/
├── jwt.ts                  # [NEW] Base64url payload decoder, exp claim check (with clock-skew safety), email/sub/role extraction
├── sessionStorage.ts       # [NEW] Bidirectional PascalCase/camelCase localStorage["auth_session"] adapter (GAP-03)
├── AuthContext.tsx         # [NEW] AuthProvider + useAuth() hook + queryClient.clear() on logout
└── ProtectedRoute.tsx      # [NEW] Renders <AccessDenied /> when unauthenticated (matching App.razor)
```

#### Bidirectional Storage Adapter (`src/auth/sessionStorage.ts` — `GAP-03`):
- **Read (`readStoredSession`)**: Reads `localStorage.getItem("auth_session")`, parses JSON, and accepts **either** Blazor's PascalCase (`AccessToken`, `RefreshToken`, `Email`, `UserId`) **or** camelCase (`accessToken`, `refreshToken`, `email`, `userId`). Validates non-empty `accessToken` and checks `isJwtExpired(accessToken)`; if expired or malformed, removes `auth_session` and returns `null`.
- **Write (`writeStoredSession`)**: Serializes **PascalCase** JSON (`{ AccessToken, RefreshToken, Email, UserId }`) into `localStorage.setItem("auth_session", ...)` so that if Render ever rolls back to the untouched Blazor container (`Section 7.3`), `System.Text.Json.JsonSerializer.Deserialize<UserSession>` in Blazor seamlessly recognizes sessions created in React v2!
- **Tenant Cache Isolation on Logout**: `logout()` removes `localStorage["auth_session"]`, clears the in-memory token ref in `api/client.ts`, and calls `queryClient.clear()` so cached data from one tenant never leaks to a subsequent login in the same tab.

---

### 2.7 Shared Accessible UI Components (`src/components/`) & Registry Alignment

```text
src/components/
├── AuthInput.tsx           # [NEW] kind: primitive — Resolves A3-001, A3-002, A3-003, A3-004
├── BaseDialog.tsx          # [NEW] kind: composite — Resolves M4-002 (focus trap, Esc, aria-modal, stacked z-index)
├── ConfirmDialog.tsx       # [NEW] kind: composite — Accessible destructive confirmation & 409 I-005 conflict display
├── AccessDenied.tsx        # [NEW] kind: composite — Ported from App.razor <NotAuthorized> card (zero inline styles)
├── NotFoundPage.tsx        # [NEW] kind: composite — Fallback * (404) view
└── RouteFocusManager.tsx   # [NEW] Utility — Sets document.title and moves focus to main h1 on route transitions (GAP-07)
```

#### Component Contracts:
1. **`AuthInput.tsx` (`primitive`)**:
   - Props (within `ux-engineer` primitive 8-prop soft guidance via native `ComponentPropsWithoutRef<'input'>` pass-through + `ref` forwarding for React Hook Form): `label?: string`, `title?: string`, `iconClass?: string`, `error?: string`, plus standard HTML `<input>` attributes (`id`, `type`, `autoComplete`, `inputMode`, `autoCapitalize`, `autoCorrect`, `disabled`, `placeholder`, etc.).
   - Renders explicit `<label htmlFor={inputId}>`, decorative icon (`aria-hidden="true"`), `<input aria-invalid={Boolean(error)} aria-describedby={error ? `${inputId}-error` : undefined} />`, and `<span id={`${inputId}-error`} role="alert" className="auth-validation-msg"><i className="bi bi-exclamation-circle-fill me-1" aria-hidden="true" />{error}</span>`.
2. **`BaseDialog.tsx` (`composite` — Resolves `M4-002`)**:
   - Props: `isOpen: boolean`, `title: string`, `subtitle?: string`, `iconClass?: string`, `size?: 'md' | 'lg' | 'xl'`, `isSubmitting?: boolean`, `zIndexLevel?: 1 | 2` (supports `INV-006` 1-level inline dialog stacking cleanly at `z-index: 1060/1070` over parent `1040/1050`!), `onClose: () => void`, `headerExtra?: ReactNode` (for wizard stepper), `footer: ReactNode`, `children: ReactNode`.
   - Accessibility (`[APG Dialog (Modal)]`):
     - Renders `role="dialog"`, `aria-modal="true"`, `aria-labelledby={titleId}`.
     - Captures `document.activeElement` before mount and restores focus to the trigger element on close.
     - Traps `Tab` / `Shift+Tab` focus strictly inside the topmost active dialog (`zIndexLevel` aware so an open inline child dialog owns the focus trap and `Escape` key without closing the parent dialog!).
     - Pressing `Escape` calls `onClose()` only when `!isSubmitting`.
     - Locks `document.body` scroll while any dialog is open.
3. **`ConfirmDialog.tsx` (`composite`)**:
   - Built atop `BaseDialog` (`size="md"`). Replaces raw `window.confirm` and `window.alert` in vehicle/contact delete flows. Displays loading spinner while `DELETE` is in flight and renders server errors (including `409 Conflict` for **Invariant `I-005`**) inside a `role="alert"` banner inside the modal so the user understands why deletion was blocked.

---

### 2.8 Layout & Feature Modules (`src/layout/` & `src/features/`)

```text
src/
├── layout/
│   ├── MainLayout.tsx              # [NEW] Conditional authenticated sidebar (GAP-07) + sticky top bar + <Outlet />
│   ├── MainLayout.module.css       # [NEW] Scoped layout shell & sticky glassmorphic top-row styles (GAP-02)
│   ├── NavMenu.tsx                 # [NEW] Accessible mobile toggler (M4-003), aria-current="page", D-04 /carriers omitted
│   └── NavMenu.module.css          # [NEW] Scoped sidebar nav, white inline-SVG icons & active indicator styles (GAP-02)
└── features/
    ├── auth/
    │   ├── LoginPage.tsx           # [NEW] Email/password login + testuser@demo.com compatible (ADR-016)
    │   └── SignupPage.tsx          # [NEW] 5-step wizard (ADR-018) + sessionStorage["signup_state"] (GAP-03)
    ├── home/
    │   ├── HomePage.tsx            # [NEW] Dual-mode switch on useAuth().isAuthenticated (ADR-019)
    │   ├── LandingView.tsx         # [NEW] 4-step Alpha Roadblock waitlist + localStorage["fleetnexus_alpha_*"] (GAP-03)
    │   └── DashboardView.tsx       # [NEW] 5 KPI tiles, skeleton/error/retry, feature toast banner, zero inline styles
    └── inventory/
        ├── InventoryPage.tsx       # [NEW] WAI-ARIA APG tablist (Vehicles / Contacts), count badges, modal orchestration
        ├── InventoryPage.module.css# [NEW] Scoped inventory tabs, status/type badges, KPI strip & <=768px mobile cards (GAP-02)
        ├── VehiclesTab.tsx         # [NEW] Search + Status/Type filters, desktop table + <=768px mobile cards, empty state
        ├── ContactsTab.tsx         # [NEW] 3 Contact KPI cards + Search + Type/Status filters, desktop table + mobile cards
        ├── VehicleDialog.tsx       # [NEW] Vehicle specs, I-002 assignments, state normalizer, garage address, INV-006 inline ContactDialog
        ├── ReassignModal.tsx       # [NEW] Current assignments, ReplacePrimary/AddSecondary radio cards, INV-009 live CDL badge
        └── contact-dialog/         # [NEW] Resolves M4-001 & GAP-06
            ├── ContactDialog.tsx   # Orchestrator: 5-step APG tab stepper, step validation, INV-006 inline VehicleDialog
            ├── StepIdentity.tsx    # Step 1: ContactType, Status, UniqueId, First/Middle/Last Name, JobTitle
            ├── StepPhones.tsx      # Step 2: Repeatable phones, primary toggle, I-001 ≥1 phone guard
            ├── StepAddressEmail.tsx# Step 3: Repeatable 4-line addresses (I-001 ≥1 guard, 2-char state) + optional repeatable emails
            ├── StepCompliance.tsx  # Step 4: CDL License #, State, Expiration Date, DOT Medical Cert Date, Emergency Contact
            └── StepReview.tsx      # Step 5: Operational Notes, Summary Header/Tiles, Vehicle Assignments & "+ Add New Vehicle"
```

#### Detailed Behavioral & Parity Specifications:
1. **`MainLayout.tsx` & `NavMenu.tsx` (`GAP-07`, `M4-003`, `M4-004`)**:
   - `<aside className="sidebar"><NavMenu /></aside>` renders **only when `isAuthenticated === true`** (matching `MainLayout.razor` lines 6–12).
   - Top header always renders `images/logo_name.png`; right side shows user email + `Log Out` button when authenticated, or `Sign In` / `Sign Up` links when unauthenticated.
   - `NavMenu.tsx` mobile hamburger toggle includes `aria-label="Toggle navigation"`, `aria-expanded={!isCollapsed}`, and `aria-controls="sidebar-nav-menu"` (`M4-003`). Active `<NavLink>` applies `.active` and `aria-current="page"`.
2. **`SignupPage.tsx` (`ADR-018` & `GAP-03`)**:
   - Exact 5-step sequence matching `Signup.razor`:
     1. `Email` (`autoComplete="username email"`, `inputMode="email"`)
     2. `FirstName` (`autoComplete="given-name"`, max 50)
     3. `LastName` (`autoComplete="family-name"`, max 50)
     4. `Password` (`autoComplete="new-password"`, min 6)
     5. `ConfirmPassword` (`autoComplete="new-password"`, matches `Password`)
   - Auto-focuses the active step's input on step transitions; pressing `Enter` validates and advances (or submits on Step 5).
   - Persists `{ CurrentStep, Email, FirstName, LastName }` in `sessionStorage["signup_state"]` on field/step change (never persisting passwords) and clears `signup_state` upon successful registration.
3. **`HomePage.tsx`, `LandingView.tsx` & `DashboardView.tsx` (`ADR-016`, `ADR-019`, `GAP-03`)**:
   - No redirects on `/`: unauthenticated users see `LandingView`; authenticated users see `DashboardView`.
   - `LandingView` preserves all 10 roadblock option cards (`High Costs`, `Complexity`, `Maintenance`, `Fuel Tracking`, `Driver Safety`, `Telematics`, `Recalls`, `Registration Renewals`, `Insurance Tracking`, `Other`), conditional custom roadblock `<textarea>`, keyboard-accessible card toggles (`<button type="button" aria-pressed={isSelected}>` upgrading Blazor's non-keyboard `<div @onclick>`!), `POST /api/alpha/register`, and `localStorage` keys (`fleetnexus_alpha_registered`, `fleetnexus_alpha_email`, `fleetnexus_alpha_roadblock`) restoring Step 4 on revisit with reset capability.
   - `DashboardView` renders all 5 KPI tiles (`Inventory`, `Maintenance`, `Fuel`, `Registration`, `Drivers & Safety`), calculated timestamp, manual `Refresh Data` trigger, 5-card skeleton loader, error retry card, zero-vehicle empty states inside each tile, and dismissible upcoming-module info banner.
4. **`InventoryPage.tsx`, `VehiclesTab.tsx` & `ContactsTab.tsx` (`ADR-020`, `I-005`)**:
   - Implements WAI-ARIA APG Tabs (`role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, `role="tabpanel"`, `ArrowLeft`/`ArrowRight` keyboard switching) for `Vehicles` and `Contacts` tabs with live total count badges.
   - `VehiclesTab`: client-side instant filter across `unitNumber`, `vin`, `make`, `model`, `licensePlate` + `Status` (`All`, `Active`, `Maintenance`, `Inactive`) + `Type` (`All`, `Truck`, `Trailer`, `Van`, `Sedan`, `SUV`, `Other`) + `Reset` button; desktop table (`>768px`) and `.mobile-card-list` (`<=768px`); per-row actions (`Reassign Driver`, `Edit Vehicle`, `Delete Vehicle`).
   - `ContactsTab`: 3 KPI summary cards (`Total Contacts`, `Active Drivers`, `Expiring Licenses (30d)`) from `GET /api/contacts/summary`; instant filter across `fullName`, `uniqueId` + `Type` (`All`, `Driver`, `FleetManager`, `Vendor`, `Customer`, `Other`) + `Status` (`All`, `Active`, `Inactive`); desktop table + mobile card list; `Edit Contact` fetches `GET /api/contacts/{id}` and **preserves `detail.vehicleAssignments`** (`GAP-06` bug fix!); `Delete Contact` uses `ConfirmDialog` and displays `409 Conflict` `I-005` messages clearly if blocked.
5. **`VehicleDialog.tsx` (`I-002` & `INV-006`)**:
   - On Edit, hydrates from `GET /api/vehicles/{id}` (including `assignedContacts` and `Garage`/primary `contactAddresses`).
   - Enforces `UnitNumber` required (≤50 chars), `Year` (1900–2100), `I-002` (`assignedContacts.length >= 1`), single-primary toggle (auto-promoting index 0 if primary is removed), and 50-state normalization on `licenseState` and `garageState`.
   - When `isInlineMode` is `false` (default), renders `+ Add New Driver / Contact` button. Clicking opens `<ContactDialog isInlineMode={true} zIndexLevel={2} ... />` while keeping all unsaved `VehicleDialog` fields intact in state. When the inline contact is saved (`POST /api/contacts`), it is appended to selectable contacts and auto-assigned to the vehicle (`Driver` role if `contactType === 'Driver'`, else `ResponsibleContact`). When `isInlineMode` is `true`, the `+ Add New Driver / Contact` button is hidden and `<ContactDialog>` is never mounted (`INV-006`).
6. **`ReassignModal.tsx` (`INV-009`)**:
   - Displays current active primary/secondary assignments, `ReplacePrimary` vs `AddSecondary` radio cards, role selector (`Driver` / `ResponsibleContact`), and contact dropdown.
   - Selecting a contact triggers `useContactDetailQuery(selectedContactId)` (`GET /api/contacts/{id}`) and renders the **`INV-009` CDL compliance card**:
     - `licenseExpirationDate < today` → red `CDL Expired (YYYY-MM-DD)` badge
     - `today <= licenseExpirationDate <= today + 30d` → amber `CDL Expires Soon (YYYY-MM-DD)` badge
     - `licenseExpirationDate > today + 30d` → green `CDL Valid` badge
     - `null` → neutral `No License On File` badge
7. **`ContactDialog.tsx` + `Step*.tsx` (`M4-001`, `I-001`, `INV-006`, `GAP-06`)**:
   - Decomposes the 996-line Blazor file into an orchestrator + 5 focused step components (`< 220 LOC` each).
   - Connected 5-step header implements `role="tablist"` / `<button role="tab" aria-selected={...}>`: clicking an earlier step navigates immediately; clicking a future step validates the current step first.
   - Enforces `I-001` (`Phones.length >= 1` in Step 2; `Addresses.length >= 1` with `addressLine1`, `city`, 2-letter `state`, `postalCode` in Step 3; trash button hidden when only 1 phone or 1 address exists; auto-reassigns primary if primary item is deleted).
   - Step 5 (`StepReview.tsx`) displays Operational Notes, dark gradient profile summary banner, primary channels & address cards, compliance summary, and **Vehicle Assignments** with `+ Add New Vehicle` (hidden when `isInlineMode === true`, launching `<VehicleDialog isInlineMode={true} zIndexLevel={2} />` when `false` and auto-appending the created vehicle to `vehicleAssignments` on save).

---

## 3. Automated Test Strategy & Matrix (`DEFER-002` Resolution)

All tests execute headlessly in CI and locally via **Vitest + React Testing Library + `@testing-library/user-event` + MSW v2** (Mock Service Worker intercepting network calls at the `fetch` layer so `src/api/client.ts` serialization, headers, and error parsing are tested end-to-end).

```text
src/test/
├── setup.ts                        # [NEW] @testing-library/jest-dom matchers, MSW server lifecycle, storage cleanup
├── testUtils.tsx                   # [NEW] renderWithProviders() wrapping MemoryRouter, QueryClientProvider, AuthProvider
└── mocks/
    ├── handlers.ts                 # [NEW] Default MSW handlers for all 16 API endpoints
    └── server.ts                   # [NEW] setupServer(...handlers)
```

| Test Suite File | Target Modules | Key Assertions & Invariants Verified |
| :--- | :--- | :--- |
| `src/auth/__tests__/jwtAndSession.test.ts` | `jwt.ts`, `sessionStorage.ts`, `AuthContext.tsx` | Valid/expired JWT `exp` detection; **`GAP-03` bidirectional storage**: hydrates Blazor PascalCase `auth_session`, hydrates camelCase, writes PascalCase on login, auto-clears expired token on boot, clears TanStack Query cache on logout, triggers logout on API `401`. |
| `src/api/__tests__/client.test.ts` | `client.ts` | **`GAP-05` 4-shape error normalizer**: `ValidationProblemDetails` `{ errors }`, domain `{ message }`, Alpha `{ error }`, envelope `{ success: false, message }`; Bearer token header injection. |
| `src/components/__tests__/AuthInput.test.tsx` | `AuthInput.tsx` | **`A3-001`–`A3-004`**: explicit `<label>` association, `autoComplete` pass-through, `aria-invalid="true"` + `aria-describedby` + `role="alert"` error rendering, `.auth-input-error` class applied. |
| `src/components/__tests__/BaseDialog.test.tsx` | `BaseDialog.tsx`, `ConfirmDialog.tsx` | **`M4-002`**: `role="dialog"`, `aria-modal="true"`, `Tab`/`Shift+Tab` focus trap, `Escape` closes when idle and is blocked when `isSubmitting`, stacked child dialog (`zIndexLevel={2}`) traps focus independently without closing parent. |
| `src/features/auth/__tests__/AuthFlows.test.tsx` | `LoginPage.tsx`, `SignupPage.tsx`, `ProtectedRoute.tsx` | Login success → stores session & navigates to `/`; login server error banner; **5-step Signup wizard** (`ADR-018`) step validation, `Enter` key advance, **`sessionStorage["signup_state"]`** restore without password persistence; `ProtectedRoute` renders `AccessDenied` card. |
| `src/features/home/__tests__/HomePage.test.tsx` | `HomePage.tsx`, `LandingView.tsx`, `DashboardView.tsx` | **`ADR-019` dual-mode `/`**: unauthenticated renders `LandingView`, validates roadblock + "Other" custom text + business email, posts to `/api/alpha/register`, persists `fleetnexus_alpha_*` keys; authenticated fetches `/api/dashboard/kpis` and renders all 5 KPI tiles + zero-fleet empty states + error retry. |
| `src/features/inventory/__tests__/VehicleDialog.test.tsx` | `VehicleDialog.tsx` | **`I-002`** blocks save with 0 assigned contacts; 50-state normalization (`"Texas"` → `"TX"`); incomplete garage address validation; **`INV-006` recursion guard**: `isInlineMode={false}` shows `+ Add New Driver / Contact` and launches inline `ContactDialog` (preserving vehicle draft on cancel/save), while `isInlineMode={true}` hides the trigger and cannot mount `ContactDialog`. |
| `src/features/inventory/__tests__/ContactDialog.test.tsx` | `ContactDialog.tsx`, `Step*.tsx` | **`M4-001` & `I-001`**: 5-step forward/backward navigation, blocks Step 2 without phone, blocks Step 3 without full address + 2-char state, prevents removing last phone/address; **`GAP-06`** preserves existing `vehicleAssignments` on edit; **`INV-006` recursion guard**: Step 5 inline `VehicleDialog` works at depth 1 and is suppressed when `isInlineMode={true}`. |
| `src/features/inventory/__tests__/ReassignModal.test.tsx` | `ReassignModal.tsx` | **`INV-009` CDL compliance badges**: renders `CDL Expired` (`< today`), `CDL Expires Soon` (`<= +30d`), `CDL Valid` (`> +30d`), and `No License On File` (`null`) upon selecting a contact; posts `ReplacePrimary` / `AddSecondary` payload to `/api/vehicles/{id}/reassign`. |
| `src/features/inventory/__tests__/InventoryPage.test.tsx` | `InventoryPage.tsx`, `VehiclesTab.tsx`, `ContactsTab.tsx` | **`ADR-020` & `I-005`**: APG keyboard tab switching (`ArrowRight`/`ArrowLeft`), search/status/type filtering, `DELETE /api/contacts/{id}` returning `409 Conflict` surfaces sole-contact message inside `ConfirmDialog`. |

---

## 4. Ordered Atomic Task Breakdown

Each task has a strict file boundary, clear dependencies, and a machine-verifiable Definition of Done (DoD). Total estimated effort across `TASK-001`–`TASK-012` (including `GAP-07`–`GAP-09` WCAG 2.2 AA tokens, zero-inline-styles cleanup, APG keyboard widgets, `ConfirmDialog`, `RouteFocusManager`, and GitHub Actions CI): **6–9 manual days** / **15–26 hours (~2.5–3.5 focused days) AI-assisted**.

| Task ID | Task Title | Whitelisted Files / Directories | Dependencies | Machine-Verifiable DoD Proof |
| :--- | :--- | :--- | :--- | :--- |
| **`TASK-001`** | **ADR Promotion, Scoped `.gitignore` Fix & API CORS Update** | `.gitignore`, `docs/ADR/ADR-024*`, `docs/ADR/README.md`, `app-fleet-nexus-net/docs/ADR/*`, `app-fleet-nexus-net/api/appfleet-nexus-api/Program.cs` | Decision sign-off (`D-01`–`D-05`) | `.\scripts\validate-adr.ps1` exits `0`; `git check-ignore -v app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.production` is NOT ignored while root `.env.production` remains ignored; `dotnet build` on API exits `0`. |
| **`TASK-002`** | **Vite + React + TS + Vitest Scaffold, Docker/Nginx & CI** | `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/{package.json,tsconfig*,vite.config.ts,vitest.config.ts,eslint.config.js,index.html,.env.*,Dockerfile,.dockerignore,nginx.conf,public/**,src/main.tsx,src/vite-env.d.ts,src/test/**}`, `.github/workflows/ui-v2-ci.yml` | `TASK-001` | `npm run verify` passes; `main.tsx` purges `blazor-resources-*` Cache Storage entries; `docker build` (without `--build-arg`) preserves `.env.production` URL and serves `/index.html` with `Cache-Control: no-store`. |
| **`TASK-003`** | **Design Tokens, Global Styles & Vite CSS Modules Port (`GAP-02`, `GAP-08`)** | `appfleet-nexus-ui-v2/src/styles/{tokens.css,app.css}`, `appfleet-nexus-ui-v2/src/layout/{MainLayout.module.css,NavMenu.module.css}`, `appfleet-nexus-ui-v2/src/features/inventory/InventoryPage.module.css` | `TASK-002` | Zero `::deep` selectors remain; Vite hashes CSS Module class names cleanly with zero Bootstrap collisions; `#b91c1c` danger token, `:focus-visible`, `prefers-reduced-motion`, and `forced-colors` rules verified. |
| **`TASK-004`** | **Domain Types, US State Normalizer, Zod Schemas & API Client (`GAP-04`, `GAP-05`)** | `appfleet-nexus-ui-v2/src/{types/**,schemas/**,utils/**,api/**}` | `TASK-002` | `client.test.ts` passes all 4 backend error envelope shapes, Bearer header injection, 401 callback, and `/api/health` contract. |
| **`TASK-005`** | **JWT Auth Context, Bidirectional Storage & Shared Primitives (`GAP-03`, `A3-*`, `M4-002`)** | `appfleet-nexus-ui-v2/src/auth/**`, `appfleet-nexus-ui-v2/src/components/{AuthInput.tsx,BaseDialog.tsx,ConfirmDialog.tsx,AccessDenied.tsx,NotFoundPage.tsx,RouteFocusManager.tsx}` + unit tests | `TASK-003`, `TASK-004` | `jwtAndSession.test.ts`, `AuthInput.test.tsx`, and `BaseDialog.test.tsx` pass 100% (including PascalCase rollback compatibility & nested focus trap). |
| **`TASK-006`** | **Application Shell (`MainLayout`, `NavMenu`) & Auth Pages (`Login`, 5-Step `Signup`)** | `appfleet-nexus-ui-v2/src/{App.tsx,layout/**,features/auth/**}` + `AuthFlows.test.tsx` | `TASK-005` | `AuthFlows.test.tsx` passes; conditional authenticated sidebar (`GAP-07`), `M4-003` accessible nav toggle, 5-step Signup wizard, and `sessionStorage["signup_state"]` verified. |
| **`TASK-007`** | **Dual-Mode Home (`LandingView` Waitlist & `DashboardView` KPIs)** | `appfleet-nexus-ui-v2/src/features/home/**` + `HomePage.test.tsx` | `TASK-006` | `HomePage.test.tsx` passes; `ADR-019` root switch, `fleetnexus_alpha_*` persistence, and all 5 KPI tiles (zero inline styles) verified. |
| **`TASK-008`** | **`VehicleDialog` & `ReassignModal` (`I-002`, `INV-009`)** | `appfleet-nexus-ui-v2/src/features/inventory/{VehicleDialog.tsx,ReassignModal.tsx}` + `VehicleDialog.test.tsx`, `ReassignModal.test.tsx` | `TASK-005` | `VehicleDialog.test.tsx` and `ReassignModal.test.tsx` pass (`I-002` contact guard, 50-state normalization, `INV-009` expired/expiring/valid/none CDL badges). |
| **`TASK-009`** | **Modular 5-Step `ContactDialog` & Bidirectional Inline Creation (`M4-001`, `I-001`, `INV-006`, `GAP-06`)** | `appfleet-nexus-ui-v2/src/features/inventory/contact-dialog/**`, `VehicleDialog.tsx` (wire real `ContactDialog`) + `ContactDialog.test.tsx` | `TASK-008` | `ContactDialog.test.tsx` & `VehicleDialog.test.tsx` pass 5-step validation, `I-001` phone/address minimum guards, `GAP-06` `vehicleAssignments` edit preservation, and `INV-006` depth-1 recursion guard in both directions. |
| **`TASK-010`** | **Unified `/inventory` Workspace (`VehiclesTab`, `ContactsTab`, `I-005` Delete Flow)** | `appfleet-nexus-ui-v2/src/features/inventory/{InventoryPage.tsx,InventoryPage.module.css,VehiclesTab.tsx,ContactsTab.tsx}` + `InventoryPage.test.tsx` | `TASK-006`, `TASK-009` | `InventoryPage.test.tsx` passes APG keyboard tab switching, filters, responsive mobile card markup, CRUD wiring, and `409 Conflict` (`I-005`) modal alert display. |
| **`TASK-011`** | **End-to-End Local API Integration, WCAG 2.2 AA Audit & Docker Smoke Test** | `appfleet-nexus-ui-v2/**` (polish/fixes only) | `TASK-007`, `TASK-010` | Full `npm run verify` passes; Docker image runs on local port and completes live smoke test against local `.NET 10` API (`testuser@demo.com` login, KPI dashboard, Vehicle/Contact CRUD, inline creation, deep-link `/inventory` hard refresh `200 OK`). |
| **`TASK-012`** | **Staging Preview Verification, Production Cutover & Post-Soak Governance Sync** | Render config + post-soak docs (`.gemini/instructions.md`, `docs/ux/REGISTRY.md`, `docs/DEFERRED.md`, `ADR-021`, `docs/infrastructure_architecture.md`) | `TASK-011` + 1–2 week prod soak | Staging & production cutover checklist (`Section 5.2`) verified with zero `_framework/` or CORS errors; `DEFER-002` marked `DELIVERED` after soak period. |

```mermaid
flowchart TD
    T1["TASK-001: ADR-024, Scoped .gitignore & API CORS"] --> T2["TASK-002: Vite/TS/Vitest Scaffold, Docker/Nginx & CI"]
    T2 --> T3["TASK-003: Design Tokens & Vite CSS Modules"]
    T2 --> T4["TASK-004: Types, Zod Schemas & 4-Shape API Client"]
    T3 --> T5["TASK-005: JWT Auth, PascalCase Session & Shared Components"]
    T4 --> T5
    T5 --> T6["TASK-006: MainLayout, NavMenu, Login & 5-Step Signup"]
    T5 --> T8["TASK-008: VehicleDialog (I-002) & ReassignModal (INV-009)"]
    T6 --> T7["TASK-007: Dual-Mode Home (Landing Waitlist & Dashboard KPIs)"]
    T8 --> T9["TASK-009: 5-Step ContactDialog (I-001) & INV-006 Inline Guards"]
    T6 --> T10["TASK-010: Tabbed /inventory Workspace & I-005 Delete Guard"]
    T9 --> T10
    T7 --> T11["TASK-011: Full Live API E2E, WCAG AA Audit & Docker Verification"]
    T10 --> T11
    T11 --> T12["TASK-012: Render Staging Preview, Cutover & Post-Soak Cleanup"]
```

---

## 5. Risks, Staging Verification, Cutover & Rollback Runbook

### 5.1 Key Technical Hazards & Mitigations
| Hazard | Impact | Concrete Mitigation Built Into Plan |
| :--- | :--- | :--- |
| **`.env.production` omitted by `.gitignore` or clobbered by empty Docker `ARG` (`GAP-01`)** | Production JS bundle calls `undefined/api/...` or `""/api/...` | Path-scoped `!app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/.env.{development,production}` in `.gitignore` **and** defaulted `ARG VITE_API_BASE_URL=https://fleet-nexus-net-api.onrender.com` with non-empty conditional export in `Dockerfile`. |
| **Browser cache / stale Blazor Cache Storage (`render_migration_reference.md` #3, `GAP-09`)** | Returning users retain stale HTML or orphaned WASM Cache Storage | `nginx.conf` sets `Cache-Control: no-store, no-cache, must-revalidate` on `= /index.html`; `main.tsx` deletes `blazor-resources-*` / `dotnet-resources-*` entries in `window.caches` (and unregisters any stray Service Workers) on boot. |
| **Session breakage across Cutover or Rollback (`GAP-03`)** | Active users logged out or Blazor rollback fails to read session | `sessionStorage.ts` reads both PascalCase and camelCase, and always writes Blazor-compatible PascalCase `{ AccessToken, RefreshToken, Email, UserId }`. |
| **Silent loss of Contact's Vehicle Assignments on Edit (`GAP-06`)** | `PUT /api/contacts/{id}` diff-sync soft-deletes unmapped assignments | `ContactsTab` / `ContactDialog` explicitly maps `detail.vehicleAssignments` onto the edit form state before opening Step 1. |
| **Infinite modal recursion or broken focus trap (`INV-006`)** | Browser hang or inaccessible keyboard navigation in nested dialog | Conditional render `!isInlineMode && isChildOpen` + `isInlineMode={true}` prop + `BaseDialog` `zIndexLevel` focus-trap stack tested in `ContactDialog.test.tsx` & `VehicleDialog.test.tsx`. |

### 5.2 Staging & Production Cutover Checklist
1. **Staging Smoke Test**:
   - Deploy `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2` as a temporary Render preview service (temporarily adding its `.onrender.com` origin to `Program.cs` CORS).
   - Verify: (a) `GET /api/health` reachable, (b) Alpha waitlist registration & `localStorage` reload persistence, (c) `SignupPage` 5-step registration, (d) `testuser@demo.com` demo login & 5 KPI cards (`ADR-016`), (e) Vehicle & Contact create/edit/delete (including `I-005` sole-contact `409` block), (f) `ReassignModal` CDL badge (`INV-009`), (g) inline Vehicle ↔ Contact creation (`INV-006`), and (h) hard browser refresh (`F5`) on `/inventory` returning `200 OK`.
2. **Production Cutover**:
   - Execute **Blue/Green Domain Swap** (move `fleetnexus.io` and `www.fleetnexus.io` custom domains in Render from the legacy Blazor service to the verified v2 service — ~0s downtime) or **In-Place Root Directory Switch** (`app-fleet-nexus-net/ui` → `app-fleet-nexus-net/ui/appfleet-nexus-ui-v2`).
   - Verify in normal and incognito browser sessions: zero `_framework/` requests, zero CORS console errors, `index.html` response header shows `Cache-Control: no-store, no-cache, must-revalidate`.
   - Remove temporary staging preview origin from `Program.cs` CORS.

### 5.3 Instant Rollback Procedure
- Re-attach `fleetnexus.io` / `www.fleetnexus.io` to the untouched legacy Blazor Render service (or revert Render Root Directory back to `app-fleet-nexus-net/ui` and redeploy).
- Because `app-fleet-nexus-net/ui/appfleet-nexus-ui/`, `app-fleet-nexus-net/ui/Dockerfile`, `app-fleet-nexus-net/ui/nginx.conf`, the API contracts, and the PostgreSQL schema are completely untouched—and `localStorage["auth_session"]` retains Blazor's PascalCase JSON schema—rollback completes in **1–3 minutes** with zero data or session loss.

---

## Appendix A: Optional `D-04` Override (If Keeping `/carriers`)
If you prefer to **keep** `/carriers` instead of retiring it in `D-04`:
- Add `src/api/carriers.api.ts` (`GET /api/carriers/top` → `{ success: boolean; count: number; data: CarrierDto[] }`).
- Add `src/features/carriers/CarriersPage.tsx` (~110 LOC reusing `.premium-table-container`, `.skeleton-row`, and `.premium-empty-state` from `app.css`) and keep the `Top Carriers` `<NavLink to="/carriers">` item in `NavMenu.tsx`.
- Adds ~1 hour to `TASK-007` with zero impact on other tasks.
