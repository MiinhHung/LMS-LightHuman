# Tech Stack Guide (LightHuman LMS)

## 1. Backend (`backend/`)

- **NestJS 12 + TypeScript (`strict`)** on Express. Entry point `src/main.ts`: `/api` prefix, CORS, `ValidationPipe`, Swagger at `/api/docs`. In code that receives a request, import `Request` from `express`; the global `Request` is the Fetch type and its `headers.get()` does not exist at runtime.
- **Prisma 6 + PostgreSQL (Supabase)**: `prisma/schema.prisma`. Main models: `User`, `EmployeeProfile`, `RefreshToken`, `LearningProgram` → `Course` → `Module` → `Lesson` / `Quiz` / `Assignment`, `CourseAssignment`, `TrainingSession` / `TrainingRegistration`, `MediaAsset`, `Notification`, `ActivityLog`, `SystemSetting`.
- **Global modules**: `PrismaModule`, `AuditModule`, `SettingsModule`, `NotificationsModule`. `QuizzesModule` and `AssignmentsModule` import `ProgressModule`.
- **Validation**: class-validator DTOs. `zod` is in `package.json` but is not the validation layer.
- **Auth**: `@nestjs/passport` + `passport-jwt` + `@nestjs/jwt`, `bcryptjs`.
- **Files**: `multer` upload, then Supabase Storage or `backend/storage/`. Size limits come from `MAX_VIDEO_SIZE_MB`, `MAX_PDF_SIZE_MB`, `MAX_SUBMISSION_SIZE_MB`.
- **Excel**: `xlsx`, generated in the backend.

## 2. Frontend (`frontend/`)

- **Next.js 16 App Router + React 19**. Read the matching guide in `node_modules/next/dist/docs/` before using a Next API. Every page is a client component.
- **Tailwind CSS v4**: tokens in `@theme` in `src/app/globals.css`; there is no `tailwind.config`.
- **Fonts** (`next/font/google` in `app/layout.tsx`): Bricolage Grotesque, Be Vietnam Pro, JetBrains Mono.
- **Icons**: `@phosphor-icons/react`. `lucide-react` is used only by the shadcn components.
- **Astryx** (`@astryxdesign/core`): theme in `src/themes/lighthuman/`; its rules apply only to new UI written with Astryx.
- **State**: `useState` + `useEffect` + `apiFetch`. No query or store library.

## 3. Anti-Patterns

- A second fetch client, or reading tokens outside `lib/api.ts`.
- A DTO field without a decorator, or `any` in a new endpoint.
- Writing `progressPct` / `status` outside `ProgressService`, or seat changes without `lockSession`.
- Hardcoding a threshold that belongs in `SystemSetting`.
- `findMany()` without `take` on data that keeps growing (attempts, audit logs, notifications).
- Changing an enum in Prisma without updating `shared.ts` and `STATUS_MAP`.
