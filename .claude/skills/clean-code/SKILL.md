---
name: clean-code
description: Pragmatic coding standards for LightHuman LMS (TypeScript — NestJS 12, Next.js 16 App Router, Prisma 6, PostgreSQL/Supabase) — concise, direct, OOP-friendly, no over-engineering, no redundant comments, strict security/validation preservation.
metadata:
  version: "2.0"
  priority: CRITICAL
---

# Clean Code - Pragmatic AI Coding Standards

> **CRITICAL SKILL** - Be **concise, direct, and solution-focused**.

---

## Core Principles

| Principle | Rule |
|-----------|------|
| **SRP** | Single Responsibility - each function/class does ONE thing |
| **DRY** | Don't Repeat Yourself - extract duplicates, reuse |
| **KISS** | Keep It Simple - simplest solution that works |
| **YAGNI** | You Aren't Gonna Need It - don't build unused features |
| **Boy Scout** | Leave code cleaner than you found it |

---

## Naming Rules

| Element | Convention |
|---------|------------|
| **Variables** | Reveal intent: `userCount` not `n` |
| **Functions** | Verb + noun: `getUserById()` not `user()` |
| **Booleans** | Question form: `isActive`, `hasPermission`, `canEdit` |
| **Constants** | SCREAMING_SNAKE: `MAX_RETRY_COUNT` |

> **Rule:** If you need a comment to explain a name, rename it.

---

## Function Rules

| Rule | Description |
|------|-------------|
| **Small** | Max 20 lines, ideally 5-10 |
| **One Thing** | Does one thing, does it well |
| **One Level** | One level of abstraction per function |
| **Few Args** | Max 3 arguments, prefer 0-2 |
| **No Side Effects** | Don't mutate inputs unexpectedly |

---

## Code Structure

| Pattern | Apply |
|---------|-------|
| **Guard Clauses** | Early returns for edge cases |
| **Flat > Nested** | Avoid deep nesting (max 2 levels) |
| **Composition** | Small functions composed together |
| **Colocation** | Keep related code close |

---

## AI Coding Style

| Situation | Action |
|-----------|--------|
| User asks for feature | Write it directly |
| User reports bug | Fix it, don't explain |
| No clear requirement | Ask, don't assume |

---

## Anti-Patterns (DON'T)

| ❌ Pattern | ✅ Fix |
|-----------|-------|
| Comment every line | Delete obvious *what* comments; keep *why* comments in English |
| Helper for one-liner | Inline the code |
| Factory for 2 objects | Direct instantiation |
| utils.ts with 1 function | Put code where used |
| "First we import..." | Just write code |
| Deep nesting | Guard clauses |
| Magic numbers | Named constants |
| God functions | Split by responsibility |

---

## 🔴 Project Guardrails (LightHuman LMS — OOP, Language, Security & Validation)

> Never sacrifice object-oriented structure, security checks, or validation in the name of brevity:

- **Language & Comments (`CLAUDE.md`)**: Write all UI labels, API error messages (`throw new ...Exception('...')`), notification content, seed data in **Vietnamese**. Code comments in **English**. Never delete existing security/domain *why* comments.
- **OOP & Strict TypeScript**: Backend uses `strict: true` (`backend/tsconfig.json`). Preserve clean OOP classes in `src/modules/<name>/` (controller, service, `*.rules.ts` for pure business logic). Avoid `any` in new TypeScript code; DTOs must have class-validator decorators (`ValidationPipe` with `whitelist: true` strips undeclared fields silently).
- **Security & Validation Invariants (DO NOT SIMPLIFY AWAY)**:
  - Auth: `JwtAuthGuard` + `RolesGuard` as `APP_GUARD` in `app.module.ts` — every route needs JWT unless `@Public()`; roles via `@Roles(...)`; current user via `@CurrentUser('id')`/`@CurrentUser('roles')` (fresh DB read per request).
  - Validation: DTO fields require class-validator decorators (stripped otherwise). Every form body is a DTO; only `PATCH /training-sessions/registrations/:regId` (checked in its service) and the `refreshToken` of logout are not. New endpoints get a DTO too.
  - Soft delete: `Course` status `ARCHIVED`; `Module`/`Lesson` use `isArchived`; queries must filter `isArchived: false` + `isPublished: true` for learners.
  - Progress: Single source of truth `ProgressService.recalculateCourseAssignment(userId, courseId)` — **must call after any completion-affecting change** (lesson progress, quiz grading, assignment review).
  - Training sessions: Registration/seat changes must run in transaction with `lockSession()` (`SELECT ... FOR UPDATE`) + `rebalanceSeats()`.
  - Media: Upload via `POST /media/upload?kind=video|pdf|submission`; Supabase Storage if configured else `backend/storage/`; signed URLs via `/media/:id/signed-url` (permission checked) or HMAC stream.
  - Audit: All writes call `auditService.log(...)` (never throws).
  - Cross-project sync: Prisma enums & `SystemSetting` keys in `settings.constants.ts` must be manually copied to `frontend/src/lib/shared.ts` and `StatusBadge.tsx`.

---

## 🔴 Before Editing ANY File (THINK FIRST!)

**Before changing a file, ask yourself:**

| Question | Why |
|----------|-----|
| **What imports this file?** | They might break |
| **What does this file import?** | Interface changes |
| **What contracts depend on this?** | Shared schemas/types/permissions might drift |
| **Is this a shared component?** | Multiple places affected |

**Quick Check (example in LMS):**
```text
File to edit: backend/src/modules/quizzes/quizzes.rules.ts
└── Who imports this? → backend/src/modules/quizzes/quizzes.service.ts, backend/test/business-rules.spec.ts
└── Do they need changes too? → Sync function signatures, test cases
```

```text
File to edit: backend/prisma/schema.prisma (any enum)
└── Who mirrors this? → frontend/src/lib/shared.ts (values, labels), frontend/src/components/ui/StatusBadge.tsx (STATUS_MAP)
└── Do they need changes too? → Sync enum values and Vietnamese labels
```

> 🔴 **Rule:** Edit the file + all dependent files in the SAME task.
> 🔴 **Never leave broken imports or missing updates.**

---

## Summary

| Do | Don't |
|----|-------|
| Write code directly | Write tutorials |
| Let code self-document | Add obvious *what* comments |
| Fix bugs immediately | Explain the fix first |
| Inline trivial wrappers | Create unnecessary files |
| Name things clearly | Use cryptic abbreviations |
| Keep functions small & flat | Write 100+ line God functions |
| Preserve OOP, auth, validation, progress invariants | Strip security or validation for brevity |

> **Remember: The user wants clean, working, secure code — not a programming lesson.**

---

## 🔴 Self-Check Before Completing (MANDATORY)

**Before saying "task complete", verify:**

| Check | Question |
|-------|----------|
| ✅ **Goal met?** | Did I do exactly what user asked? |
| ✅ **Files edited?** | Did I modify all necessary files and dependents? |
| ✅ **Security & Validation intact?** | Guards, DTO validation, progress recalculation, soft-delete filters, training session locks preserved? |
| ✅ **No errors?** | `tsc --noEmit`, `prisma validate`, `typecheck`, `format:check`, `build` pass? |
| ✅ **Nothing forgotten?** | Any edge cases, Vietnamese copy, cross-project sync missed? |

> 🔴 **Rule:** If ANY check fails, fix it before completing.

---

## Project Verification Commands (LightHuman LMS)

| Scope | Check | Command |
|-------|-------|---------|
| **Backend** | TypeScript strict check (`strict: true`) | `cd backend && npx tsc --noEmit` |
| **Database** | Prisma schema syntax & relations | `cd backend && npx prisma validate` |
| **Frontend** | TypeScript typecheck | `cd frontend && npm run typecheck` |
| **Frontend** | Prettier format check | `cd frontend && npm run format:check` |
| **Frontend** | Next.js production build | `cd frontend && npm run build` |

> **Caution:** `npm run prisma:migrate` and `npm run prisma:deploy` change the database behind `DIRECT_URL`. Run them only when the user asked for a migration. `npm run build` is safe: it is `nest build` and never touches the database.

---

### 🔴 Verification Output Handling (READ → SUMMARIZE → FIX)

**When running verification checks after an edit or audit, you MUST:**

1. **Run the relevant command(s)** and capture ALL output (`tsc`, `prisma validate`, `typecheck`, `format:check`, `build`).
2. **Parse the output** — identify exact `File:Line` errors, warnings, and passing checks.
3. **If auditing/reporting (or when fixing requires scope expansion)**, summarize clearly to the user:

```markdown
## Verification Results: [command]

### ❌ Errors Found (X items)
- [File:Line] Error description 1

### ⚠️ Warnings (Y items)
- [File:Line] Warning description

### ✅ Passed
- Check summary
```

4. **Confirm or fix** according to the task scope, then **re-run the failing check** until clean before claiming completion.

> 🔴 **VIOLATION:** Running a check and ignoring failures or claiming pass without re-running after the final edit = FAILED task.

