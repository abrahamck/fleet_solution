# ADR-024: React + TypeScript SPA Frontend Migration (`appfleet-nexus-ui-v2`)

* **Status**: Accepted
* **Date**: 2026-12-23

---

## Context & Problem Statement
FleetNexus originally adopted Blazor WebAssembly (`appfleet-nexus-ui`) when a single-container `.NET` MVP deployment (hosting API and UI together under one runtime) was envisioned. Subsequently, the deployment topology evolved into two decoupled containers on Render (`ASP.NET Core 10` API and `nginx:alpine` static UI — see `render_migration_reference.md` and `ADR-021`), removing the single-container runtime constraint.

As frontend complexity has grown (multi-step wizards, nested inline entity creation dialogs, compliance badges, and automated UI testing needs tracked in `DEFER-002`), Blazor WebAssembly introduces heavier client payloads (`.NET` WASM runtime download), slower Docker/CI build stages (`dotnet/sdk:10.0`), and higher friction for headless component testing and modern UI iteration.

---

## Decision
Build a replacement **React + TypeScript Single-Page Application (Vite)** inside a parallel folder (`app-fleet-nexus-net/ui/appfleet-nexus-ui-v2/`) while keeping the existing Blazor WebAssembly client (`app-fleet-nexus-net/ui/appfleet-nexus-ui/`) untouched as an immediate rollback fallback until production cutover and soak testing succeed.

Key constraints of this decision:
1. **Zero Backend API Breaking Changes**: `appfleet-nexus-ui-v2` consumes the existing REST/JSON endpoints and follows API-centric JWT authentication (`ADR-002`, `ADR-005`).
2. **Static Container Parity**: The v2 frontend builds via `node:22-alpine` and serves static assets via `nginx:alpine` (or Render Static Site) with no Node.js runtime in production.
3. **Full Architectural & UX Parity**: Preserves `ADR-018` (multi-step wizard), `ADR-019` (state-aware root routing `/`), `ADR-020` (unified tabbed `/inventory`), and domain invariants (`I-001`, `I-002`, `I-005`, `INV-006`, `INV-009`).
4. **Automated Component Testing**: Adopts Vitest + React Testing Library from Day 1, resolving `DEFER-002`.

Detailed execution plan: [docs/migrations/react-ui-v2-migration-plan.md](../migrations/react-ui-v2-migration-plan.md).

---

## Alternatives Considered
* **Stay on Blazor WebAssembly & Add bUnit**: Avoids migration effort (~6–9 manual days / ~2.5–3.5 AI-assisted days), but retains larger WASM bundle payloads, heavier `.NET` SDK frontend builds, and a smaller UI ecosystem/component testing story.
* **Next.js (SSR / Node Runtime)**: Provides SSR/RSC capabilities, but requires running an active Node.js runtime container on Render instead of pure `nginx:alpine` static hosting — unnecessary for an authenticated B2B SaaS operational app.
* **In-Place Rewrite (Replace `appfleet-nexus-ui` directly)**: Eliminates temporary dual folders, but removes the ability to fall back cleanly to the working Blazor UI if migration issues arise.

---

## Consequences & Trade-offs
* **Positive Impacts**:
  * Safe, reversible parallel-folder rollout with zero backend/database migration risk.
  * Smaller browser bundle size and faster initial load times (no `.NET` WASM runtime download).
  * Faster frontend builds (`node:22-alpine` vs. `dotnet/sdk:10.0`) and instant HMR during local development.
  * First-class component testing (Vitest + React Testing Library), resolving `DEFER-002` and preventing runtime UI regressions such as circular component rendering.
  * Opportunity to cleanly resolve open UX/accessibility findings (`A3-001`–`M4-004` in `docs/ux/REGISTRY.md`).
* **Risks & Trade-offs**:
  * Introduces a second language/toolchain (TypeScript + Node/npm) alongside the C#/.NET backend.
  * Requires a brief frontend feature freeze during migration to prevent double maintenance.
  * Requires updating repository agent rules/skills (`.gemini/instructions.md`, `ux-engineer`, `REGISTRY.md`) and `ADR-021` after production cutover.
* **Migration Paths**: High reversibility during rollout — Render hosting can switch back to `app-fleet-nexus-net/ui/Dockerfile` in minutes with zero API or database impact.
