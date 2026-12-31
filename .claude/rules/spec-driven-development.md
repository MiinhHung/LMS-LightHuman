---
trigger: always_on
description: Mandatory Spec-Driven Development (SDD) rule — define and verify a clear specification before coding any feature, API, schema, or non-trivial change in LightHuman LMS.
---

# Spec-Driven Development (SDD) — Mandatory Pre-Coding Rule

> Transforming ad-hoc coding into a structured, iterative workflow where the specification is the core artifact.

## Core Philosophy

Spec-Driven Development (SDD) prioritizes precise, structured specifications over immediate coding. Its value lies in eliminating the **"ambiguity tax"** — costly cycles of hallucination, security drift, and rework caused by vague requirements. The specification is the primary source of truth from which code, checks, and documentation are derived, pairing AI execution speed with engineering rigor and human orchestration.

---

## Mandatory Workflow (Before Writing Code)

Before writing implementation code for any feature, endpoint, schema change, UI flow, or non-trivial refactor/fix in `E:\LMS-LightHuman`, follow these three steps:

### 1. Inspect & Clarify First (No Guessing)
- Read the existing code across affected boundaries first (`backend/prisma/schema.prisma`, `backend/src/modules/**/`, `backend/src/common/`, `frontend/src/app/**/`, `frontend/src/components/**/`, `frontend/src/lib/**/`, `CLAUDE.md`).
- Surface ambiguities (permissions, edge cases, API contract, UI behavior, theme tokens) and ask the user to clarify whenever material intent is uncertain rather than assuming.

### 2. Define the Specification Before Coding
State a clear, machine-readable/structured **Spec** (as an implementation plan artifact for multi-file/complex work, or a concise structured spec block in chat for smaller scoped tasks) covering:

1. **Goal & Atomic Scope**: What changes, which layers/files are touched (`backend` / `frontend` / `prisma`), and what stays untouched.
2. **Contracts & Data Flow**:
   - Prisma schema/enums (if any) — see `backend/prisma/schema.prisma`.
   - NestJS DTO + class-validator validation (`backend/src/modules/**/dto/*.dto.ts`), `@Public()` / `@Roles()` guards, and service-layer logic.
   - Frontend types (`frontend/src/lib/shared.ts`), `apiFetch` in `frontend/src/lib/api.ts`, and data fetching patterns in `useEffect` inside client components.
3. **OOP, Security & Rate-Limit Guardrails (Non-Negotiable)**:
   - Auth: `JwtAuthGuard` + `RolesGuard` registered as `APP_GUARD` in `app.module.ts`; every route needs JWT unless `@Public()`; roles enforced via `@Roles(...)`.
   - Current user via `@CurrentUser('id')` / `@CurrentUser('roles')` (reads fresh from DB each request).
   - Validation: `ValidationPipe` with `whitelist: true` — DTO fields must have class-validator decorators; every form body is a DTO; only `PATCH /training-sessions/registrations/:regId` (checked in its service) and the `refreshToken` of logout are not. Shared date, time and integer checks: `src/common/validation/fields.ts`.
   - Soft delete: `Course` status `ARCHIVED`; `Module`/`Lesson` use `isArchived` flag; queries must filter `isArchived: false` + `isPublished: true` for learners.
   - Progress: single source of truth `ProgressService.recalculateCourseAssignment()` — must be called after any completion-affecting change.
   - Media: Supabase Storage (if configured) else `backend/storage/`; signed URLs via `/media/:id/signed-url` or HMAC stream URLs.
4. **UI & Language Spec**:
   - All UI labels, validation/error messages, empty states, notifications, seed data in **Vietnamese** (`<html lang="vi">`).
   - Code comments in **English**.
   - Tailwind v4 tokens in `@theme` of `frontend/src/app/globals.css` (navy, gold, paper, ink, muted, success/danger/warn).
   - Shared UI primitives: `components/ui/layout.tsx` (PageHeader, Panel, EmptyState, StatTile, Tabs), `useConfirmDialog()`, `app/admin/_components/ui.tsx`.
   - Icons from `@phosphor-icons/react`.
5. **Atomic Task Decomposition & Acceptance Criteria**:
   - Ordered checklist of small, verifiable implementation tasks.
   - Explicit verification commands and edge-case checks that prove completion.

### 3. Implement Strictly Against the Spec & Verify
- Execute each atomic task cleanly according to the spec and the active project skills in `.claude/skills/*` (mirrored in `.agents/skills/*`): `clean-code`, `software-architecture`, `senior-fullstack`, `nextjs-best-practices`, `frontend-design`, `web-performance-optimization`, `systematic-debugging`, `code-reviewer`.
- Design skills are opt-in and must map onto the existing `@theme` tokens: `hallmark` (new pages/sites only), `hairline-create` / `hairline-adopt` (line illustrations), and the `unslop` plugin (de-generic existing UI). Astryx rules in `frontend/AGENTS.md` apply only to new Astryx-built UI.
- If requirements or technical findings diverge from the spec during implementation, update the spec first instead of silently drifting.
- Verify safely after final edits:
  - Backend: `cd backend && npx tsc --noEmit` + `npx prisma validate` (if schema changed); `npm run build` is only `nest build`; never run `prisma:migrate` / `prisma:deploy` unless a migration was asked for.
  - Frontend: `cd frontend && npm run typecheck && npm run format:check && npm run build` before reporting completion.

