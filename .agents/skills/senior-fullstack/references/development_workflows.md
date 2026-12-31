# Development Workflows (LightHuman LMS)

## 1. Environment Setup

1. Run `npm install` in `backend/` and in `frontend/` separately (npm only; the backend blocks pnpm and yarn).
2. Copy `backend/.env.example` → `backend/.env`:
   - `DATABASE_URL` (Supabase pooler, port 6543, `pgbouncer=true`) and `DIRECT_URL` (port 5432, used by `prisma migrate`)
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (dev defaults outside production; at least 32 characters in production or the app stops at startup)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (leave empty to store uploads in `backend/storage/`)
   - `CORS_ORIGIN` (comma-separated), `API_PORT` (default 4000)
3. `frontend/.env.local`: `NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api`).
4. `npm run dev` at the repo root starts backend (`:4000`) and frontend (`:3000`). Swagger: `http://localhost:4000/api/docs`.

## 2. Feature Checklist

### Backend
1. **Schema**: edit `backend/prisma/schema.prisma`, then ask before running `npm run prisma:migrate` (it changes the database). Copy enum changes to `frontend/src/lib/shared.ts` and `STATUS_MAP` in `StatusBadge.tsx`.
2. **DTO**: `dto/*.dto.ts`, a class-validator decorator on every field, Vietnamese messages.
3. **Rule**: put new business logic in `<name>.rules.ts` as a pure function and test it in `backend/test/`.
4. **Service**: load data, check ownership, call the rule, write (use `prisma.$transaction` for several writes), recalculate progress if completion changed, call `auditService.log(...)`, create notifications.
5. **Controller**: thin; `@Roles(...)` or `@Public()`; fixed routes (`my`, `submissions`) before `:id`.
6. **Setting**: a new threshold goes in `DEFAULT_SYSTEM_SETTINGS` and in `frontend/src/lib/shared.ts`.

### Frontend
1. Client page in `app/<route>/page.tsx`, wrapped in `<AppShell>` (`requireAdmin` / `requireMentor` when needed), plus a menu item in `groups` in `components/layout/AppShell.tsx`.
2. Load with `apiFetch` in `useEffect`; handle loading, empty, error and full states.
3. Reuse `components/ui/layout.tsx`, `app/admin/_components/ui.tsx`, `useConfirmDialog()`, and the `@theme` tokens.
4. Files: `apiUploadFile` (with progress) and `apiDownloadFile` (Excel).

## 3. Verification

```bash
cd backend && npx tsc --noEmit && npx prisma validate && npm test && npm run format:check
cd frontend && npm run typecheck && npm run format:check && npm run build
```

`npm test` covers only pure `*.rules.ts` functions. For anything that touches the DB or a guard, call the endpoint as well (Swagger, or `curl` with a token from `/auth/login`): type checks do not catch a wrong runtime type.

> **Caution**: `prisma:migrate`, `prisma:deploy` and `prisma:seed` write to the database in `.env`, which may be shared. Run them only when asked.

## 4. Troubleshooting

- **Backend stops at startup in production**: JWT secrets missing or shorter than 32 characters.
- **Every authenticated route returns 500**: look in `JwtStrategy.validate`; it runs before every controller.
- **Logged out after the access token expires**: check that the refreshed pair is stored, since a used refresh token is revoked.
- **A DTO field never arrives**: it has no class-validator decorator, so `whitelist` removed it.
- **Progress does not move**: `recalculateCourseAssignment` was not called, or the module has unfinished required items.
- **Accented letters look different from the rest of a word**: the font has no `vietnamese` subset.
