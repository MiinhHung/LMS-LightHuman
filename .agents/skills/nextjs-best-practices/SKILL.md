---
name: nextjs-best-practices
description: Next.js 16 App Router + React 19 + Tailwind CSS v4 architecture principles for LightHuman LMS. Covers component boundaries, client-side data fetching, routing, mutations, caching, bundle splitting, and security/validation preservation.
---

# Next.js 16 App Router Best Practices (LightHuman LMS)

> Architectural principles for LightHuman LMS's **Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + NestJS 12** stack. All pages are client components (`'use client'`) with data fetching via `apiFetch` in `useEffect`. No server data fetching, API routes, or middleware.

---

## 1. Component Boundaries: Client Components & Data Fetching

### Decision Tree

```text
What does this component need?
│
├── Interactive local state, DOM refs, forms, event handlers
│   └── Feature / Interactive UI component (`components/**`, `app/**/page.tsx`)
│
├── Server data fetching, route params, permission checks
│   └── Page component (`app/**/page.tsx`) — client component, data via `apiFetch` in `useEffect`
│
└── Pure layout / display (badges, cards, charts, rows)
    └── Stateless presentational component receiving typed props (`components/ui/**`, `components/course/**`)
```

### By Default

| Layer | Responsibility |
|-------|----------------|
| **Pages (`app/**/page.tsx`)** | Route params (`useParams()`), page-level layout, permission awareness via `AppShell`, composing feature sections, data fetching in `useEffect` |
| **Hooks (`lib/` or component-local)** | `apiFetch` calls, local state, shared UI behaviors (e.g., `useConfirmDialog`, `useAction`) |
| **Components (`components/**`)** | Reusable stateless/controlled UI primitives using Tailwind v4 `@theme` tokens |

---

## 2. Data Fetching & Client State Patterns

### Single Authenticated Client (`frontend/src/lib/api.ts`)

- **Always** call backend APIs through the shared `apiFetch` function in `frontend/src/lib/api.ts`:
  - Access and refresh tokens are stored in `localStorage`, in every environment.
  - Auto-attaches `Authorization: Bearer <token>` header.
  - On 401: attempts **one** token refresh via `/auth/refresh`, then retries original request.
  - Throws `ApiError` with Vietnamese message from backend.
- `apiUploadFile` and `apiDownloadFile` for upload with progress and Excel download.
- Never instantiate a separate `fetch`/`axios` client for authenticated endpoints.

### Data Flow & Caching Strategy

| Data Type | Pattern |
|-----------|---------|
| **Server data (courses, quizzes, assignments, users, etc.)** | `apiFetch` in `useEffect` inside page/component; manual state (`useState`/`useReducer`) |
| **Client UI state (modals, forms, filters)** | `useState`, `useReducer`, `useAction` (busy/error state) |
| **Mutations (create/update/delete)** | `apiFetch` call → `reload` callback from `EditorCtx` → Vietnamese toast via `notify` |

> **No TanStack Query / Zustand / React Query** — this project uses simple `useEffect` + `apiFetch` pattern. Do not introduce external caching libraries unless architecturally justified.

---

## 3. Routing, Auth Guards & Layout (`frontend/src/app/`)

### File & Component Conventions

| Role | LightHuman LMS Equivalent |
|------|---------------------------|
| Route UI | Client component page in `app/**/page.tsx` (`'use client'`) |
| Shared shell | `AppShell` (`components/layout/AppShell.tsx`) — navigation, role guards |
| Loading state | Manual `loading` state + `TableSkeleton` (`app/admin/_components/ui.tsx`) or `animate-pulse` blocks |
| Error boundary | Manual `try/catch` + `useConfirmDialog` / toast (no React Error Boundary used) |
| Denied / unauthorized | `AppShell` redirects to `/login`; `requireAdmin`/`requireMentor` props block rendering |
| Auth pages | `app/login`, `app/register` — `AuthShell` (`components/auth/AuthShell.tsx`), no `AppShell`. `/register` is UI only: the backend has no register endpoint |

### Route Organization Rules

- **Every page wraps in `<AppShell>`** (`components/layout/AppShell.tsx`):
  - Redirects unauthenticated users to `/login`.
  - Accepts `requireAdmin` / `requireMentor` props to guard admin/mentor pages.
  - Contains the menus (`userNavItems` and `adminNavGroups` in `AppShell.tsx`) — add new pages there.
  - Frontend guards are UX only; real protection is `@Roles` on backend.
- Pages are client components, so read route params with `useParams()` / `useSearchParams()` from `next/navigation`.
- Provider setup: `AuthProvider` (`lib/auth-context.tsx`) at root layout level.

---

## 4. Backend Endpoints & Mutations (NestJS 12 + class-validator)

Mutations hit REST endpoints under `/api` prefix (NestJS controllers in `backend/src/modules/**/`):

- **Validation**: DTOs in `backend/src/modules/**/dto/*.dto.ts` with class-validator decorators. `ValidationPipe` with `whitelist: true` strips undeclared fields silently — **every DTO field must have a decorator**. Every form body is a DTO; only `PATCH /training-sessions/registrations/:regId` (checked in its service) and the `refreshToken` of logout are not.
- **Auth & RBAC Invariants**:
  - `JwtAuthGuard` + `RolesGuard` as `APP_GUARD` in `app.module.ts` — every route needs JWT unless `@Public()`.
  - Roles via `@Roles(...)` decorator; current user via `@CurrentUser('id')`/`@CurrentUser('roles')` (fresh DB read per request).
  - Service-level data checks: privileged (ADMIN/HR_ADMIN/MENTOR) see drafts/answers; Mentor only grades/reviews for own `managerId` learners; only ADMIN assigns ADMIN role.
- **Soft Delete**: `Course` status `ARCHIVED`; `Module`/`Lesson` use `isArchived`; queries must filter `isArchived: false` + `isPublished: true` for learners.
- **Progress**: Single source of truth `ProgressService.recalculateCourseAssignment()` — **must call after any completion-affecting change**.
- **Training Sessions**: Registration/seat changes in transaction with `lockSession()` + `rebalanceSeats()`.
- **Media**: `POST /media/upload?kind=video|pdf|submission` → Supabase Storage or `backend/storage/`; signed URLs via `GET /media/:id/signed-url` (permission checked) or HMAC stream.
- **Audit**: All writes call `auditService.log(...)` (never throws).

---

## 5. Performance & Bundle Principles (`frontend/next.config.ts`)

- **Code Splitting**: Next.js 16 App Router automatically code-splits by route. All pages are client components — ensure heavy libraries (if any) are dynamically imported.
- **UI Polish**: Reserve async layout height with `TableSkeleton` or `animate-pulse` blocks, set explicit image dimensions/`aspect-ratio`, and give every animation a `prefers-reduced-motion` fallback in `globals.css`.
- **Fonts**: loaded with `next/font/google` in `app/layout.tsx`; see section 6.

---

## 6. Metadata, Fonts & Vietnamese Language (`frontend/src/app/layout.tsx`)

- Keep `<html lang="vi">` in root layout.
- Vietnamese `<title>` / `<meta name="description">` per page.
- Fonts: `Bricolage Grotesque` (headings), `Be Vietnam Pro` (text, controls and figures), loaded with `next/font/google` in `layout.tsx` and mapped to `--font-display` / `--font-sans` in `globals.css` `@theme`.
- The Astryx theme (`src/themes/lighthuman/lighthumanTheme.ts`) sets the same two families. Change a font in all three places, then run `npx astryx theme build src/themes/lighthuman/lighthumanTheme.ts`.
- Any new font must have a `vietnamese` subset in `next/font` and load it; never name a font variable `--font-sans`, which would overwrite the token.
- All UI labels, empty states, validation messages, toasts, notifications, seed data in **Vietnamese**. Code comments in **English**.

---

## 7. Caching Boundaries

| Layer | Rule |
|-------|------|
| Static build assets (`/_next/static/*`) | Next.js default immutable caching |
| Authenticated API responses (`/api/*`) | **Never** public-cache on CDN/shared proxies |
| Client data cache | Manual `useState` + `reload` pattern (no TanStack Query) |

---

## 8. Anti-Patterns

| ❌ Don't | ✅ Do |
|----------|-------|
| Use `'use server'`, Server Actions, or Next.js API routes | Use client components + `apiFetch` to NestJS backend |
| Create extra `fetch`/`axios` clients or bypass `apiFetch` | Use `frontend/src/lib/api.ts` exclusively |
| Hardcode light/dark colors or bypass `AppShell` guards | Use CSS tokens from `globals.css` `@theme` and `AppShell` |
| Skip loading/error states or leave raw English errors | Use a skeleton, `Notice`/`Alert`, `useConfirmDialog`, `notify` with Vietnamese messages |
| Read or write tokens outside `lib/api.ts` | Use `getStoredTokens` / `setStoredTokens`; moving to httpOnly cookies needs a backend change first |
| Introduce TanStack Query / Zustand without architectural reason | Stick to `useEffect` + `apiFetch` + `useState` pattern |

---

## 9. Project Structure (LightHuman LMS)

```text
frontend/src/
├── app/
│   ├── layout.tsx              # Root layout, AuthProvider, <html lang="vi">
│   ├── globals.css             # Tailwind v4 @theme (navy, gold, paper, ink, muted, success/danger/warn...)
│   ├── page.tsx                # Landing page
│   ├── login/, register/       # Auth pages (AuthShell, no AppShell)
│   ├── onboarding/             # Onboarding program
│   ├── admin/                  # Admin pages (requireAdmin)
│   ├── courses/[id]/page.tsx   # Course detail (unlockNextOnPass client-side)
│   ├── quizzes/                # Quiz pages
│   ├── assignments/            # Assignment pages
│   ├── training-sessions/      # Training session pages
│   ├── dashboard/              # Learner dashboard
│   ├── profile/                # Profile page
│   └── notifications/          # Notifications page
├── components/
│   ├── ui/
│   │   ├── layout.tsx          # PageHeader, Panel, EmptyState, StatTile, Tabs
│   │   ├── ConfirmDialog.tsx   # ConfirmProvider, useConfirmDialog
│   │   └── StatusBadge.tsx     # STATUS_MAP for Vietnamese status labels
│   ├── course/
│   │   └── LessonNotes.tsx     # Renders lesson description format (##, -, >, !)
│   ├── layout/AppShell.tsx     # AppShell: auth redirect, role guards, menus
│   ├── auth/, settings/        # AuthShell, account settings tabs
│   ├── brand/                  # LogoIntro (home opening), EmblemFan, Book loader
│   └── home/                   # TrainingMenu, HomeCarousel, OnboardingSteps, CompanyFeed, AccountNotice, VideoCard
├── themes/lighthuman/          # Astryx theme (fonts); run `astryx theme build` after edits
├── lib/
│   ├── api.ts                  # apiFetch (Bearer, auto-refresh 401), apiUploadFile, apiDownloadFile
│   ├── auth-context.tsx        # AuthProvider (user, isAdminOrHr, isMentor)
│   ├── shared.ts               # Types, role labels, SystemSetting keys (synced from backend)
│   └── brand-content.ts        # Company intro content
└── astryx-themes.ts            # Generated by `astryx theme`, do not edit

frontend/public/images/         # Light Human logos
frontend/next.config.ts         # Empty config

backend/src/
├── main.ts                     # NestJS bootstrap, prefix /api, ValidationPipe, Swagger
├── app.module.ts               # APP_GUARD (JwtAuthGuard, RolesGuard), Global modules
├── common/
│   ├── config/secrets.ts       # JWT secret validation (>=32 chars in prod)
│   ├── decorators/auth.decorators.ts  # @Public, @Roles, @CurrentUser
│   └── guards/auth.guards.ts   # JwtAuthGuard, RolesGuard
├── modules/
│   ├── auth/                   # Login, refresh, logout, revoke sessions, me, change password, JwtStrategy
│   ├── users/                  # User CRUD, roles, profiles
│   ├── departments/            # Department management
│   ├── programs/               # LearningProgram, Course, Module, Lesson
│   ├── progress/               # ProgressService.recalculateCourseAssignment
│   ├── quizzes/                # Quiz, Attempt, Question, grading
│   ├── assignments/            # Assignment, Submission, MentorReview
│   ├── training-sessions/      # Session, Registration, Waitlist, lockSession/rebalanceSeats
│   ├── media/                  # Upload, signed URL, HMAC stream
│   ├── notifications/          # In-app notifications
│   ├── reports/                # Reports, KPI
│   ├── settings/               # SystemSetting (getNumber/getBoolean)
│   └── audit/                  # Audit logging
└── prisma/                     # PrismaModule, PrismaService (@Global)

backend/test/                   # Unit tests for *.rules.ts (business-rules, curriculum-rules, reports-rules)
```

---

## Verification

```bash
# Frontend
cd frontend && npm run typecheck && npm run format:check && npm run build

# Backend
cd backend && npx tsc --noEmit && npx prisma validate
```

