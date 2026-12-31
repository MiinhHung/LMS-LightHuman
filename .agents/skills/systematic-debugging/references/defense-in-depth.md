# Defense-in-Depth Validation

## Overview

When fixing a bug caused by invalid data, missing authorization, or stale state, adding a check in only one place can be bypassed by another route, caller, or client state.

**Core principle:** Validate at every layer data passes through so the bug becomes structurally impossible.

## The Four Layers in LightHuman LMS

### Layer 1: Boundary / Middleware Validation
- **Frontend forms:** Check required fields and bounds before calling `apiFetch`. This is for the user's benefit only.
- **Guards and pipe:** `JwtAuthGuard`, `RolesGuard` with `@Roles(...)`, and `ValidationPipe` with a class-validator decorator on every DTO field.

### Layer 2: Service & Domain Rules
- Check ownership with `@CurrentUser('id')`, never an id from the body: the learner owns the attempt, the mentor manages the learner (`managerId`), the course is assigned or open.
- Put the decision in a pure function in `*.rules.ts` and test it in `backend/test/`.
- Check that referenced rows exist and are not archived, and wrap multi-table writes in `prisma.$transaction` (with `lockSession()` for training seats).

### Layer 3: Environment & Infrastructure Guards
- Startup check of the JWT secrets (`assertSecretsConfigured()` in `common/config/secrets.ts`).
- Database constraints: unique keys (`courseId + userId`) and foreign keys in `schema.prisma`.
- Throw NestJS exceptions with clear Vietnamese messages; anything else reaches the user as a bare 500.

### Layer 4: Derived State & Forensics
- Recalculate derived data (`ProgressService.recalculateCourseAssignment`, `rebalanceSeats`) and reload the page data after a mutation.
- Record writes with `auditService.log(...)`; log unexpected errors without secrets or raw tokens.

