# Bug Patterns Reference (LightHuman LMS)

Concrete failure patterns to look for in `backend/` (NestJS 12, Prisma 6, PostgreSQL) and `frontend/` (Next.js 16, React 19, Tailwind v4).

## 1. Security & Access

- **Route open by mistake**: `@Public()` on a route that returns private data, or a new admin route with no `@Roles(...)` (any logged-in learner can call it).
- **IDOR**: using `userId` from the body or params without comparing it to `@CurrentUser('id')` or the caller's role.
- **Mentor scope missing**: grading or KPI code that does not check `EmployeeProfile.managerId`.
- **Role escalation**: a user update that lets HR_ADMIN grant ADMIN.
- **Answer leak**: returning quiz questions or attempts to a learner without `formatAttemptForLearner`; `isCorrect` or the explanation appears in the network tab.
- **Draft leak**: a learner query without `isPublished: true`, `isArchived: false` or course status `PUBLISHED`.
- **File leak**: returning `storagePath` or a permanent URL instead of `/media/:id/signed-url`.
- **Wrong `Request` type**: a file that uses the global (Fetch) `Request` compiles with `req.headers.get(...)`, which throws at runtime on Express. Import `Request` from `express` and use `req.headers.authorization`.

## 2. Validation & Data

- **Silently dropped field**: a DTO property without a class-validator decorator is removed by `whitelist`; the API returns 200 and the value is not saved.
- **Unvalidated endpoint**: a new `@Body()` typed `any` or inline skips `ValidationPipe`; it needs a DTO. On PATCH, `@IsOptional()` lets `null` through to required columns; use `@ValidateIf(isProvided(...))`.
- **Partial write**: several related writes outside `prisma.$transaction`.
- **Hard delete of history**: deleting a question that has answers, or an assignment that has submissions.
- **Route shadowing**: a fixed route (`my`, `submissions`) declared after `:id` is never reached.
- **Date and time**: `sessionDate` is a `DateTime` but `startTime` / `endTime` are `"HH:mm"` strings; comparing only one gives the wrong day or hour. The app runs in `Asia/Ho_Chi_Minh`.

## 3. Domain Invariants

- **Stale progress**: a completion change without `recalculateCourseAssignment`.
- **Overbooked session**: counting seats or changing a registration without `lockSession()` inside the transaction, or without `rebalanceSeats()` after a seat is freed.
- **Quiz timing**: trusting the client clock, or removing the 120-second grace period.
- **Attempt limit**: ignoring `extraAttemptsGranted`.
- **Hardcoded threshold**: a number that already has a `SystemSetting` key; or a new key added in only one of `settings.constants.ts` and `shared.ts`.
- **In-memory state**: the login counter and token blacklist are per process; code that relies on them breaks with two instances.

## 4. Frontend

- **Missing states**: no loading, empty or error branch; `data.items.length` on a response that failed.
- **Effect bugs**: missing dependency, double fetch, or a timer or listener without cleanup (video heartbeat, quiz countdown).
- **Raw fetch**: skipping `apiFetch`, so there is no token refresh and no Vietnamese error.
- **UI-only guard**: `requireAdmin` in `AppShell` without `@Roles` on the endpoint.
- **Enum drift**: a new Prisma enum value without a label in `shared.ts` / `STATUS_MAP`.
- **Style drift**: hardcoded hex, a font outside the three project families, or a font without the `vietnamese` subset.
