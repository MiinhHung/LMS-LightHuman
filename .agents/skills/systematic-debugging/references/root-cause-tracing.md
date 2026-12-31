# Root Cause Tracing

## Overview

Bugs often manifest deep in the call stack (a 500 on every authenticated route, `401` after a refresh, `PrismaClientKnownRequestError` deep in a service, progress that never moves). Fixing only where the error surfaces treats a symptom.

**Core principle:** Trace backward through the call chain until you find the original trigger, then fix at the source.

## The Tracing Process

1. **Observe the Symptom:** Capture full error message, stack trace, HTTP code, and Prisma error code.
2. **Find Immediate Cause:** Locate the exact line and inputs reaching it.
3. **Ask: What Called This?** Walk upstream through service → controller → `ValidationPipe` → `RolesGuard` / `JwtAuthGuard` / `JwtStrategy` → `apiFetch` → the `useEffect` or handler in the page.
4. **Keep Tracing Up:** Check where the invalid/empty/`undefined` value, stale derived row, or missing header originated.
5. **Fix at Original Source:** Fix the upstream producer and add layered guards (`references/defense-in-depth.md`).

## LightHuman LMS Trace Checkpoints

- **401 or sudden logout:** Trace `frontend/src/lib/api.ts` (`tryRefreshToken`, which tokens are stored) → `AuthController.refresh` → `AuthService.refresh` (rotation revokes the old token) → `JwtStrategy.validate` (blacklist, `isActive`).
- **500 on every authenticated route:** `JwtStrategy.validate` or a guard is throwing; test `/api/auth/me` first.
- **Value not saved, no error:** Check that the DTO field has a class-validator decorator (`whitelist` drops it).
- **Wrong progress or status:** Check every call to `recalculateCourseAssignment`, then `progress.rules.ts`.
- **Wrong seat count:** Check that the change ran under `lockSession()` and ended with `rebalanceSeats()`.
- **Wrong label or raw enum on screen:** Compare the Prisma enum with `shared.ts` and `STATUS_MAP`.

## Temporary Instrumentation

Log context before the failing operation (never print secrets or JWTs):

```typescript
console.error('DEBUG trace:', {
  route: req.originalUrl,
  userId: req.user?.id,
  keys: Object.keys(req.body ?? {}),
  stack: new Error().stack,
});
```

Remove all temporary debug instrumentation before finalizing Phase 4.

