---
name: senior-fullstack
description: Comprehensive fullstack development skill for LightHuman LMS (NestJS 12, Next.js 16 App Router, Prisma 6, PostgreSQL/Supabase, Tailwind CSS v4). Covers end-to-end feature delivery, OOP and clean layered architecture, security and validation invariants, performance, and verification workflows. Use when building new features, designing APIs or UI flows, refactoring modules, or auditing fullstack code quality.
---

# Senior Fullstack (LightHuman LMS)

Complete engineering guide for designing, implementing, and hardening fullstack features in `E:\LMS-LightHuman` while preserving object-oriented abstractions, security boundaries, validation, and production reliability.

## Tech Stack (LightHuman LMS)

- **Language & Runtime**: TypeScript across both projects, Node `>=20` (`.nvmrc` or system), **two independent npm projects** (no workspace): `backend/`, `frontend/`.
- **Backend**: NestJS 12, Prisma 6 (PostgreSQL via Supabase), Supabase Storage (`@supabase/supabase-js` optional — falls back to `backend/storage/`), Passport JWT + RBAC, class-validator + `ValidationPipe`, `bcryptjs`, `@nestjs/jwt`. Port 4000, prefix `/api`.
- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS v4 (`@theme` in `globals.css`), `@phosphor-icons/react`. Port 3000. All pages client components (`'use client'`), data via `apiFetch` in `useEffect`.
- **Language Convention**: UI copy, API errors (`throw new ...Exception('...')`), notifications, seed data in **Vietnamese**; code comments in **English**.

## Core Capabilities & Architecture

### 1. Layered Backend Design & OOP Abstractions

Keep responsibilities cleanly separated across backend modules (`backend/src/modules/<name>/`):

- **Controllers**: Handle HTTP layer — route params, DTO validation (auto via `ValidationPipe`), call service, return response. Thin — no business logic.
- **Services**: Business logic, DB access via Prisma, transaction management (`prisma.$transaction`), call `ProgressService.recalculateCourseAssignment()` after completion-affecting changes, call `auditService.log()` for writes.
- **`*.rules.ts` files**: Pure functions for business rules (grading, timeouts, completion, seat availability). **Only unit-tested code** (`backend/test/*.spec.ts`). No DB access.
- **DTOs** (`dto/*.dto.ts`): class-validator decorators required (whitelist strips undeclared fields). Every form body has one.
- **Global Modules** (`@Global()`): `PrismaModule`, `AuditModule`, `SettingsModule`, `NotificationsModule` — inject directly, no import needed.
- **Guards**: `JwtAuthGuard` + `RolesGuard` as `APP_GUARD` in `app.module.ts` — all routes need JWT unless `@Public()`; roles via `@Roles(...)`; current user via `@CurrentUser('id')`/`@CurrentUser('roles')` (fresh DB read per request).

### 2. Security, Auth & Validation Invariants (Non-Negotiable)

Never weaken or bypass these core safeguards:

- **JWT Secrets**: `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` >= 32 chars in production (`NODE_ENV=production`); app exits on startup if missing (`src/common/config/secrets.ts`).
- **Auth & RBAC**: 4 roles: `ADMIN`, `HR_ADMIN`, `MENTOR`, `LEARNER`. `Permission`/`RolePermission` tables exist but not enforced. Service-level checks: privileged (ADMIN/HR_ADMIN/MENTOR) see drafts/answers; Mentor only grades/reviews for own `managerId` learners; only ADMIN assigns ADMIN role.
- **Validation**: `ValidationPipe` with `whitelist: true` — DTO fields must have class-validator decorators. Every form body is a DTO; only `PATCH /training-sessions/registrations/:regId` (checked in its service) and the `refreshToken` of logout are not.
- **Soft Delete**: `Course` status `ARCHIVED`; `Module`/`Lesson` use `isArchived`; queries filter `isArchived: false` + `isPublished: true` for learners. Cannot delete questions with answers, options of such questions, or assignments with submissions.
- **Progress Calculation**: Single source of truth `ProgressService.recalculateCourseAssignment(userId, courseId)` — **must call after any completion-affecting change** (lesson progress, quiz grading, assignment review). Progress = required modules completed / total required (or all if none). Module complete when all required lessons `COMPLETED`, quizzes passed, assignments `PASSED`. `OVERDUE` only set when this function runs (no cron).
- **Quiz**: `questionOrderJson` stores shuffled order; server time limit + 120s grace; exact-match MCQ; essay → `PENDING_REVIEW`; learner never sees `isCorrect` (filtered by `showAnswerPolicy`); extra attempts via `extraAttemptsGranted`.
- **Training Sessions**: All seat counting/status changes in transaction with `lockSession()` (`SELECT ... FOR UPDATE`) + `rebalanceSeats()` (waitlist promotion, OPEN/FULL sync).
- **Media**: `POST /media/upload?kind=video|pdf|submission` → Supabase Storage if configured else `backend/storage/` (bucket `local-storage`); never public; signed URLs via `GET /media/:id/signed-url` (permission checked) or HMAC stream (`/media/:id/stream`, 1hr expiry).
- **Audit & Notifications**: All writes call `auditService.log(...)` (never throws); in-app notifications created in service with frontend `linkUrl` (e.g., `/courses/:id`, `/quizzes/attempts/:id`).
- **Cross-Project Sync**: Prisma enums & `SystemSetting` keys in `settings.constants.ts` (`DEFAULT_SYSTEM_SETTINGS`) **must be manually copied** to `frontend/src/lib/shared.ts` and `frontend/src/components/ui/StatusBadge.tsx` (`STATUS_MAP`).

### 3. Frontend Architecture (`frontend/src/`)

- **Single API Client** (`lib/api.ts`): `apiFetch` — Bearer token from `localStorage`, auto-refresh on 401 (one retry), throws `ApiError` with Vietnamese message. `apiUploadFile`/`apiDownloadFile` for upload with progress and Excel download.
- **Auth & Layout**: `AuthProvider` (`lib/auth-context.tsx`) provides `user`, `isAdminOrHr`, `isMentor`. Every page wraps in `<AppShell>` (`components/layout/AppShell.tsx`) — redirect unauthenticated, `requireAdmin`/`requireMentor` guards, menus (`userNavItems` and `adminNavGroups` in `AppShell.tsx`).
- **State**: `useState`/`useReducer` + `useEffect` for data fetching (no TanStack Query/Zustand). `useAction()` hook for busy/error state in admin editors. `useConfirmDialog()` replaces `window.confirm`/`prompt`.
- **UI Primitives**: `components/ui/layout.tsx` (PageHeader, Panel, EmptyState, StatTile, Tabs), `app/admin/_components/ui.tsx` (class constants, Field, Modal, Toolbar, Notice), `components/course/LessonNotes.tsx` (lesson description format).
- **Fonts**: `Bricolage Grotesque` (headings), `Be Vietnam Pro` (text, controls and figures) via `next/font/google` in `app/layout.tsx`, repeated in the Astryx theme `src/themes/lighthuman/`.
- **Styling**: Tailwind v4 `@theme` in `globals.css` (navy, gold, paper, ink, muted, success/danger/warn...), custom classes `.btn-primary`, `.btn-secondary`, `.card-editorial`, `.type-display`, `.type-figure`.

## Development Workflow

### 1. Inspect Existing Contracts First

Before adding an endpoint, schema, or UI page:
- Check `backend/prisma/schema.prisma`, `backend/src/modules/**/dto/`, `backend/src/modules/**/*.rules.ts`, `frontend/src/lib/shared.ts`, `frontend/src/components/ui/StatusBadge.tsx` — so types, enums, Vietnamese labels, and SystemSetting keys align end-to-end.
- Check `CLAUDE.md` first, then the actual source files; when a document and the code disagree, the code is right.

### 2. Implement with Safety & Verification

- **Backend**: add DTO → implement `*.rules.ts` pure function + test → service calls rule + `prisma.$transaction` if multi-write + `ProgressService.recalculateCourseAssignment()` if affects completion + `auditService.log()` → controller with `@Roles`/`@Public` → verify `tsc --noEmit` + `prisma validate`.
- **Frontend**: add types to `shared.ts` if new enum/status → page component wraps `AppShell` + `useEffect` with `apiFetch` → reuse `components/ui/` primitives + `globals.css` tokens → verify `typecheck` + `format:check` + `build`.

### 3. Run Static & Build Checks

```bash
# Backend
cd backend && npx tsc --noEmit && npx prisma validate
# `npm run build` is `nest build` only; `prisma:migrate` / `prisma:deploy` are the commands that change the database

# Frontend
cd frontend && npm run typecheck && npm run format:check && npm run build

# Unit tests (backend only, pure rules)
cd backend && npm test
# or specific: npx jest test/business-rules.spec.ts
```

## Best Practices Summary

- **Correctness & OOP**: Encapsulate business rules in pure `*.rules.ts` functions; keep controllers thin; services orchestrate transactions, progress recalc, audit.
- **Performance**: Bound list queries (`take`/`pagination`), avoid N+1 Prisma (`include`/`select`), read each SystemSetting once per request (`SettingsService` has no cache, every call is a query), keep Next.js route-level code splitting.
- **Security**: Validate every DTO with class-validator, enforce `@Roles` + service-level data checks, preserve soft-delete filters, progress recalc invariant, training session locks.
- **Maintainability**: Keep UI/errors/notifications/seed in Vietnamese; comments in English; reuse shared primitives; manual sync for cross-project enums/settings.

