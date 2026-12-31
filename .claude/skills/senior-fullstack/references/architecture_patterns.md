# Architecture Patterns (LightHuman LMS)

## 1. Request Lifecycle

```text
Client component (useEffect → apiFetch, frontend/src/lib/api.ts)
  │  Authorization: Bearer <access token from localStorage>
  ▼
NestJS (backend/src/main.ts): CORS (CORS_ORIGIN), prefix /api
  ├── JwtAuthGuard (APP_GUARD) — skipped by @Public()
  │     └── JwtStrategy.validate: blacklist check, reads user + roles from the DB
  ├── RolesGuard (APP_GUARD) — checks @Roles(...)
  ├── ValidationPipe (whitelist, transform) — drops DTO fields without a decorator
  └── Controller → Service → *.rules.ts (pure) / Prisma / Storage
        │
        ▼ throw new ...Exception('thông báo tiếng Việt')
  Response { statusCode, message } → ApiError(message, status) in the client
```

There is no custom exception filter: an error that is not an `HttpException` reaches the client as `500 Internal server error`.

## 2. Authentication & Sessions

- **Access token**: JWT `{ sub, email, roles }`, lifetime `JWT_ACCESS_EXPIRES_IN` (default `1d`). The roles in it are not trusted; `JwtStrategy` reads them again from the DB.
- **Refresh token**: JWT signed with `JWT_REFRESH_SECRET` (default `7d`). Only its SHA-256 hash is stored, in `RefreshToken`. `/auth/refresh` revokes the old token and returns a **new pair**; the client must store both.
- **Logout**: puts the access token on an in-memory blacklist and revokes the refresh token. `/auth/revoke-all-sessions` revokes every refresh token of the user.
- **Login limit**: 5 failed attempts per IP in 15 minutes, counted in memory.
- The blacklist and the login counter are `Map`s in `auth.service.ts`: they are lost on restart and not shared between instances. Move them to shared storage before running more than one instance.

## 3. Authorization

- Roles: `ADMIN`, `HR_ADMIN`, `MENTOR`, `LEARNER`. `Permission` / `RolePermission` exist in the schema but nothing checks them.
- Route level: `@Roles(...)`. Data level: in the service.
  - ADMIN / HR_ADMIN / MENTOR see drafts and answers.
  - A mentor grades and evaluates only learners whose `EmployeeProfile.managerId` is that mentor.
  - Only ADMIN can grant ADMIN.
- Take the user id from `@CurrentUser('id')`, never from the body.

## 4. Domain Invariants

- **Progress**: only `ProgressService.recalculateCourseAssignment(userId, courseId)` writes `CourseAssignment.progressPct` and `status`. Call it after lesson progress, quiz grading and assignment review.
- **Training seats**: inside `prisma.$transaction`, call `lockSession(tx, id)` first, then `rebalanceSeats(tx, session)`.
- **Quiz answers**: learners receive attempts only through `formatAttemptForLearner`; never return `isCorrect` directly.
- **Files**: never public. `GET /media/:id/signed-url` checks access, then returns a Supabase signed URL or an HMAC URL for `/media/:id/stream` (1 hour).
- **Soft delete**: `Course.status = ARCHIVED`, `Module` / `Lesson` `isArchived`.
- There are no background jobs or websockets. `OVERDUE` is written only when progress is recalculated; reports derive it from `deadline`.
