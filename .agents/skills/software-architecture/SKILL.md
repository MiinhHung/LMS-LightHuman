---
name: software-architecture
description: Guide for quality-focused software architecture and OOP/Clean Architecture/DDD design in LightHuman LMS (NestJS 12, Next.js 16, Prisma 6). Use when designing new modules, refactoring large controllers/pages, isolating domain logic, or auditing separation of concerns.
---

# Software Architecture Development Skill (LightHuman LMS)

This skill provides guidance for quality-focused software development and architecture in `E:\LMS-LightHuman`. It is based on Clean Architecture, Domain-Driven Design (DDD), and object-oriented principles.

## Code Style Rules

### General Principles

- **Early return pattern**: Always use early returns when possible over nested conditions for better readability
- Avoid code duplication through creation of reusable functions, classes, and modules
- Decompose long (more than 80 lines of code) components and functions into multiple smaller components and functions. If they cannot be used anywhere else, keep them in the same file. If a file grows beyond ~200 lines of mixed responsibilities, split it into cohesive, domain-named modules
- Prefer arrow functions for stateless handlers/callbacks and clean TypeScript classes (`class`) for stateful abstractions, errors, and strategy/store implementations

### Best Practices

#### Library-First Approach

- **ALWAYS search existing project dependencies and proven libraries before writing custom code**
  - Reuse libraries already installed in `backend/package.json` and `frontend/package.json` (`@nestjs/*`, `prisma`, `class-validator`, `class-transformer`, `passport`, `passport-jwt`, `bcryptjs`, `@nestjs/jwt`, `@supabase/supabase-js`, `xlsx`, `@phosphor-icons/react`, `tailwindcss`)
  - Avoid introducing redundant libraries when an existing one already covers the requirement
- **When custom code IS justified:**
  - Specific business logic unique to the LMS domain (e.g., `*.rules.ts` pure functions: quiz grading, progress calculation, seat availability, training session locking)
  - Performance-critical paths with special requirements (e.g., the video heartbeat limits in `ProgressService`)
  - Security-sensitive code requiring full control (`JwtStrategy`, `JwtAuthGuard`, `RolesGuard`, `media` signed URL generation)

#### Architecture and Design

- **Clean Architecture, OOP & DDD Principles:**
  - Follow domain-driven design and LMS ubiquitous language (Chương trình/Program, Khóa học/Course, Mô-đun/Module, Bài học/Lesson, Quiz, Bài thực hành/Assignment, Lớp training/Training Session, KPI) — with user-facing copy, errors, notifications, seed data in **Vietnamese**; code comments in **English**
  - Separate domain rules and authorization policies from HTTP transport (NestJS controllers) and React UI (client components)
  - Use OOP classes/interfaces where state, lifecycle, or polymorphism exists (`ProgressService`, `SettingsService`, `MediaService`, `JwtStrategy`, pure `*.rules.ts` functions)
  - Define use cases clearly and keep boundaries explicit across `Controller → Service → *.rules.ts (pure) → Prisma/Storage`
- **Naming Conventions:**
  - **AVOID** creating generic dumping-ground files: `utils.ts`, `misc.ts`, `common.ts`, `shared.ts`
  - **USE** domain-specific names: `quizzes.rules.ts`, `progress.rules.ts`, `training-sessions.rules.ts`, `assignments.rules.ts`, `LessonNotes.tsx`, `LessonEditor.tsx`, `ModuleCard.tsx`
  - Note: `backend/src/modules/<name>/` and `frontend/src/components/` are existing directories — place only focused, domain-named files inside them rather than generic catch-all files
  - Each module should have a single, clear purpose
- **Separation of Concerns:**
  - Do NOT mix complex business rules, permission math, or raw API fetching inside React JSX components — move data fetching to `useEffect` + `apiFetch` in page components, local state to `useState`/`useReducer`/`useAction`
  - Keep NestJS controllers thin: DTO validation via `ValidationPipe`, permission via `@Roles`/`@CurrentUser`, business logic in Service, pure rules in `*.rules.ts`, multi-step DB workflows in Service using `prisma.$transaction`
  - Maintain clear boundaries between modules (`auth`, `users`, `departments`, `programs`, `progress`, `quizzes`, `assignments`, `training-sessions`, `media`, `notifications`, `reports`, `settings`, `audit`)

#### Anti-Patterns to Avoid

- **NIH (Not Invented Here) Syndrome:**
  - Don't replace NestJS `JwtAuthGuard` + `RolesGuard` + `JwtStrategy` with custom auth
  - Don't replace `ProgressService.recalculateCourseAssignment()` as single source of truth for progress
  - Don't hand-roll validation instead of class-validator DTOs + `ValidationPipe`
  - Don't introduce TanStack Query/Zustand — project uses `useEffect` + `apiFetch` pattern
- **Poor Architectural Choices:**
  - Mixing domain/permission logic with React UI components
  - Embedding complex multi-table queries or business calculations inline inside controllers
  - Weakening security boundaries (`@Roles`, `@Public`, `@CurrentUser`, service-level data checks, soft-delete filters, progress recalc invariant, training session `lockSession`/`rebalanceSeats`)
  - Bypassing `AppShell` for new pages (breaks auth redirect, menu, role guards)
- **Generic Naming Anti-Patterns:**
  - `utils.ts` with unrelated functions
  - `helpers/misc.ts` as a dumping ground
  - `common/shared.ts` with unclear purpose
- Remember: Every line of custom code is a liability that needs maintenance and verification

#### Code Quality

- Proper error handling: throw typed exceptions (`NotFoundException`, `ForbiddenException`, `BadRequestException` with Vietnamese messages), centralized exception filter if needed
- Break down complex logic into smaller, reusable functions or focused classes (`*.rules.ts`)
- Avoid deep nesting (max 3 levels; prefer 1-2 with guard clauses)
- Keep functions focused and under ~50 lines when possible
- Keep files focused and decompose monolithic files cleanly without breaking dependent imports across `backend/` and `frontend/`

## Project Guardrails & Verification (LightHuman LMS)

- **Security & Validation Preservation**: Architectural refactors must never remove or bypass `JwtAuthGuard`/`RolesGuard` as `APP_GUARD`, `@Roles`/`@Public`/`@CurrentUser`, `ValidationPipe(whitelist: true)`, service-level data checks (privileged roles, mentor `managerId`), soft-delete filters (`isArchived`, `Course` status `ARCHIVED`), `ProgressService.recalculateCourseAssignment()` invariant, training session `lockSession`/`rebalanceSeats` transaction, cross-project enum/settings sync.
- **Contract Sync**: Keep Prisma enums & `SystemSetting` keys in `settings.constants.ts` (`DEFAULT_SYSTEM_SETTINGS`) **manually synced** to `frontend/src/lib/shared.ts` and `frontend/src/components/ui/StatusBadge.tsx` (`STATUS_MAP`).
- **Safe Verification**:
  - `cd backend && npx tsc --noEmit && npx prisma validate` (`npm run build` is only `nest build`; never run `prisma:migrate` / `prisma:deploy` unless a migration was asked for)
  - `cd frontend && npm run typecheck && npm run format:check && npm run build`

