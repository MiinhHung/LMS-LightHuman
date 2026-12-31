# Light Human Internal LMS

Hệ thống Quản lý Đào tạo Nội bộ (Learning Management System) cho công ty **Light Human**, gồm 3 phân hệ chính:

1. **Hội nhập & Văn hóa (`ONBOARDING`)**: Lộ trình đào tạo nhân viên mới theo phòng ban và chức danh.
2. **Đào tạo Chuyên môn (`KNOWLEDGE`)**: Chương trình đào tạo Headhunter (6 modules), bài giảng Video/PDF, Quiz bắt buộc theo từng module, bài tập thực hành và đánh giá KPI.
3. **Lớp Training Trực tiếp (`Training Sessions`)**: Lịch đào tạo (tuần/tháng), đăng ký tham gia với khóa chỗ tự động trong transaction (`SELECT ... FOR UPDATE`), danh sách chờ (waitlist), duyệt đăng ký và điểm danh.

---

## Kiến trúc & Công nghệ

Repo gồm **hai dự án `npm` độc lập** (không có `package.json` gốc hay npm workspaces), mọi lệnh cài đặt và chạy đều thực hiện bên trong từng thư mục `backend/` hoặc `frontend/`:

- **Backend (`backend/`)**: NestJS 11, TypeScript, Prisma 6 + PostgreSQL (Supabase), Passport JWT + RBAC (`ADMIN`, `HR_ADMIN`, `MENTOR`, `LEARNER`), Swagger (`/api/docs`), Supabase Storage (tự động fallback về lưu trữ local tại `backend/storage/` kèm HMAC Signed URLs khi dev), chạy ở cổng `4000` với prefix `/api`.
- **Frontend (`frontend/`)**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 (`@theme` trong `src/app/globals.css`), `@phosphor-icons/react`, chạy ở cổng `3000`.

---

## Cấu trúc thư mục

```text
LMS-LightHuman/
├── backend/                          # NestJS API + Prisma ORM (cổng 4000, /api)
│   ├── prisma/
│   │   ├── schema.prisma             # Schema cơ sở dữ liệu PostgreSQL
│   │   ├── seed.ts                   # Dữ liệu mẫu (tài khoản, 6 chặng Headhunter, lớp training)
│   │   ├── headhunter-content.ts     # Nội dung chi tiết bài học Headhunter
│   │   └── migrations/               # Lịch sử migration
│   ├── src/
│   │   ├── main.ts                   # Entry point (prefix /api, CORS, ValidationPipe, Swagger)
│   │   ├── app.module.ts             # Đăng ký ConfigModule, guards toàn cục (JwtAuthGuard, RolesGuard)
│   │   ├── common/                   # Secrets config, @Public/@Roles/@CurrentUser, guards
│   │   ├── prisma/                   # PrismaModule & PrismaService (@Global)
│   │   └── modules/                  # assignments, audit, auth, departments, media,
│   │                                 # notifications, programs, progress, quizzes,
│   │                                 # reports, settings, training-sessions, users
│   ├── test/                         # Unit tests bằng Jest (luật nghiệp vụ thuần *.rules.ts)
│   ├── scripts/require-npm.js        # Chặn cài bằng pnpm/yarn
│   ├── .env.example                  # Mẫu biến môi trường backend
│   └── package.json
├── frontend/                         # Next.js 16 App Router (cổng 3000)
│   ├── public/images/                # Logo Light Human
│   ├── src/
│   │   ├── app/                      # Các trang client component; app/admin/* là trang quản trị
│   │   ├── components/
│   │   │   ├── layout/               # AppShell (sidebar, điều hướng, phân quyền hiển thị)
│   │   │   ├── brand/                # Brand & Book components
│   │   │   ├── home/                 # CompanyFeed, VideoCard
│   │   │   ├── ui/                   # StatusBadge, ConfirmDialog, layout primitives
│   │   │   └── course/               # LessonNotes (render định dạng nội dung bài học)
│   │   └── lib/
│   │       ├── api.ts                # apiFetch (Bearer token, auto refresh 401), upload/download
│   │       ├── auth-context.tsx      # AuthProvider (user, isAdminOrHr, isMentor)
│   │       ├── shared.ts             # Kiểu dữ liệu, nhãn vai trò & cài đặt mặc định
│   │       └── brand-content.ts      # Nội dung giới thiệu công ty
│   ├── .env.example                  # Mẫu biến môi trường frontend (NEXT_PUBLIC_API_URL)
│   └── package.json
├── CLAUDE.md                         # Tài liệu hướng dẫn kiến trúc & quy ước kỹ thuật chi tiết
└── README.md
```

---

## Hướng dẫn Cài đặt & Chạy Local

### 1. Yêu cầu hệ thống
- **Node.js** `>= 20.0.0`
- **npm** `>= 10.0.0` *(chỉ dùng `npm`; backend có script `preinstall` chặn `pnpm`/`yarn` để tránh lỗi Prisma Client)*
- **PostgreSQL** (Supabase hoặc PostgreSQL local)

### 2. Thiết lập & Chạy Backend (`cd backend`)

1. Tạo file biến môi trường từ mẫu:
   ```bash
   cd backend
   cp .env.example .env
   ```
   Cập nhật các biến quan trọng trong `backend/.env`:
   - `DATABASE_URL`: Chuỗi kết nối Transaction Pooler của Supabase (cổng `6543`, `pgbouncer=true`) dùng lúc runtime.
   - `DIRECT_URL`: Chuỗi kết nối trực tiếp PostgreSQL/Supabase (cổng `5432`) dùng cho `prisma migrate`.
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Secret ký JWT *(ngoài production có fallback dev mặc định; khi `NODE_ENV=production` bắt buộc phải cấu hình tối thiểu 32 ký tự)*.
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` *(tùy chọn)*: Nếu để trống, file upload sẽ tự động lưu tại `backend/storage/` và phát qua Signed URL cục bộ.
   - `API_PORT=4000` và `CORS_ORIGIN="http://localhost:3000"`.

2. Cài đặt dependencies, khởi tạo database & chạy server:
   ```bash
   npm install               # tự động chạy prisma generate
   npm run prisma:migrate    # tạo/cập nhật bảng theo prisma/schema.prisma
   npm run prisma:seed       # nạp dữ liệu mẫu (idempotent)
   npm run dev               # chạy nest start --watch (bắt buộc có file .env)
   ```
   - **Backend API**: http://localhost:4000/api
   - **Swagger API Docs**: http://localhost:4000/api/docs

### 3. Thiết lập & Chạy Frontend (`cd frontend`)

1. Cài đặt dependencies và cấu hình biến môi trường (tùy chọn, mặc định đã trỏ về `http://localhost:4000/api`):
   ```bash
   cd frontend
   npm install
   cp .env.example .env.local
   ```

2. Chạy môi trường Development:
   ```bash
   npm run dev               # next dev -p 3000
   ```
   - **Frontend**: http://localhost:3000

### Lưu ý khi chạy Local
- **Xung đột cổng (`EADDRINUSE`)**: Nếu cổng `3000` hoặc `4000` đang bị tiến trình cũ chiếm dụng, chạy lệnh PowerShell sau để giải phóng:
  ```powershell
  Get-NetTCPConnection -LocalPort 3000,4000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
  ```
- **Cache Next.js**: Không chạy `npm run build` trong `frontend/` khi `npm run dev` đang chạy vì cả hai dùng chung thư mục `frontend/.next`. Nếu lỡ chạy cùng lúc, hãy tắt dev, xóa `frontend/.next` rồi chạy lại.
- **`frontend/AGENTS.md`**: Chứa block hướng dẫn Next.js 16 do `next dev` tự động đồng bộ lại, không cần xóa.

---

## Kiểm tra, Định dạng & Build Production

Cả hai dự án đều dùng **Prettier** để định dạng code (không dùng ESLint).

### Backend (`cd backend`)
```bash
npm test                                  # chạy toàn bộ unit test (jest --runInBand)
npx jest test/business-rules.spec.ts      # chạy một file test cụ thể
npx jest -t "isSessionFull"               # chạy theo tên test case
npm run format:check                      # kiểm tra định dạng (npm run format để tự sửa)
npm run build                             # build production ra dist/
npm run start:prod                        # chạy bản production (node dist/main)
npm run prisma:deploy                     # chạy migration trên môi trường deploy
```

### Frontend (`cd frontend`)
```bash
npm run typecheck                         # kiểm tra kiểu TypeScript (tsc --noEmit)
npm run format:check                      # kiểm tra định dạng (npm run format để tự sửa)
npm run build && npm run start            # build và chạy Next.js production (cổng 3000)
```

---

## Tài khoản Seed kiểm thử

Tất cả tài khoản mẫu dùng chung mật khẩu: **`Password@123`**

| Vai trò | Email | Mô tả |
|---|---|---|
| **ADMIN + HR_ADMIN + MENTOR** | `admin@lighthuman.vn` | Quản trị toàn bộ: cấu hình hệ thống, khóa học, nhân sự, lớp training, báo cáo, chấm bài, đánh giá KPI, điểm danh và làm mentor |
| **LEARNER** | `hocvien1@lighthuman.vn` | Học viên 1 (được giao chương trình Onboarding & Headhunter) |
| **LEARNER** | `hocvien2@lighthuman.vn` | Học viên 2 |

---

## Quy ước phát triển & đồng bộ

- **Ngôn ngữ**: Giao diện, thông báo lỗi API, thông báo (notifications) và dữ liệu seed dùng **tiếng Việt**; comment trong mã nguồn dùng tiếng Anh.
- **Đồng bộ thủ công giữa Backend & Frontend**: Do hai dự án tách rời, khi thay đổi enum trong [backend/prisma/schema.prisma](backend/prisma/schema.prisma) hoặc key trong [backend/src/modules/settings/settings.constants.ts](backend/src/modules/settings/settings.constants.ts), cần cập nhật tương ứng ở [frontend/src/lib/shared.ts](frontend/src/lib/shared.ts), [StatusBadge.tsx](frontend/src/components/ui/StatusBadge.tsx) và [admin/settings/page.tsx](frontend/src/app/admin/settings/page.tsx).
- Xem thêm chi tiết kiến trúc module, quy tắc tính tiến độ, quiz, khóa chỗ lớp training, media signed URLs và cấu trúc UI tại [CLAUDE.md](CLAUDE.md).
