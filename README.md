# Light Human Internal LMS

Hệ thống Quản lý Đào tạo Nội bộ (Learning Management System) cho công ty **Light Human**, gồm 3 phân hệ chính:
1. **Hội nhập & Văn hóa (Onboarding)**: Lộ trình đào tạo nhân viên mới theo phòng ban và chức danh.
2. **Đào tạo Chuyên môn (Knowledge Training)**: Chương trình đào tạo Headhunter (6 modules), bài giảng Video/PDF, Quiz bắt buộc theo từng module, bài tập thực hành và đánh giá KPI.
3. **Lớp Training Trực tiếp (Training Sessions)**: Lịch đào tạo (tuần/tháng), đăng ký tham gia với khóa chỗ tự động (atomic capacity locking), danh sách chờ (waitlist), duyệt thủ công/tự động và điểm danh.

---

## Kiến trúc & Công nghệ

- **Monorepo**: `npm` workspaces (`apps/web`, `apps/api`, `packages/shared`)
- **Frontend (`apps/web`)**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, `@phosphor-icons/react`
- **Backend (`apps/api`)**: NestJS 11, TypeScript, Passport JWT + RBAC (`ADMIN`, `HR_ADMIN`, `MENTOR`, `LEARNER`), Swagger (`/api/docs`)
- **Database & Storage**: PostgreSQL (Supabase) + Prisma ORM (`prisma/schema.prisma`) + Supabase Storage (kèm local filesystem fallback với HMAC Signed URLs khi chạy dev)

---

## Cấu trúc thư mục

```text
LMS-LightHuman/
├── apps/
│   ├── api/                          # NestJS API (/api, Swagger tại /api/docs)
│   │   ├── src/
│   │   │   ├── main.ts, app.module.ts
│   │   │   ├── common/               # config (secret JWT), decorators, guards dùng chung
│   │   │   ├── prisma/               # PrismaService
│   │   │   └── modules/<tính năng>/  # auth, users, departments, programs, progress, quizzes,
│   │   │       │                     # assignments, training-sessions, media, notifications,
│   │   │       │                     # reports, settings, audit
│   │   │       ├── <tính năng>.module.ts      # khai báo module
│   │   │       ├── <tính năng>.controller.ts  # route HTTP
│   │   │       ├── <tính năng>.service.ts     # nghiệp vụ + truy vấn DB
│   │   │       ├── <tính năng>.rules.ts       # luật nghiệp vụ thuần (có unit test)
│   │   │       └── dto/<tính năng>.dto.ts     # dữ liệu đầu vào + validate
│   │   └── test/                     # unit test (Jest)
│   └── web/                          # Next.js (học viên + quản trị)
│       ├── public/images/            # logo gốc + bản trong suốt (logo-light/dark/emblem)
│       └── src/
│           ├── app/                  # các trang (App Router), app/admin/* là trang quản trị
│           ├── components/
│           │   ├── layout/           # AppShell (sidebar, điều hướng, phân quyền trang)
│           │   ├── brand/            # Logo
│           │   ├── ui/               # StatusBadge…
│           │   └── course/           # LessonNotes (hiển thị nội dung bài học)
│           └── lib/                  # api.ts (gọi API), auth-context.tsx (phiên đăng nhập)
├── packages/
│   └── shared/                       # Kiểu dữ liệu, nhãn tiếng Việt & cài đặt mặc định dùng chung
├── prisma/
│   ├── schema.prisma                 # Prisma schema
│   ├── seed.ts                       # Dữ liệu mẫu (tài khoản, 6 chặng Headhunter, lớp training)
│   └── headhunter-content.ts         # Nội dung bài học chép từ PDF "Quy trình đào tạo tuyển dụng"
├── scripts/require-npm.js            # Chặn cài bằng pnpm/yarn (dự án dùng npm)
├── .env.example                      # Mẫu biến môi trường
└── package.json                      # Script chung (dev, build, test, format, prisma:*)
```

---

## Hướng dẫn Cài đặt & Chạy Local

### 1. Yêu cầu hệ thống
- **Node.js** `>= 20.0.0`
- **npm** `>= 10.x` (đi kèm Node.js)
- **PostgreSQL** (Supabase hoặc PostgreSQL local)

### 2. Cấu hình biến môi trường
Sao chép `.env.example` thành `.env` ở thư mục gốc (và/hoặc `apps/api/.env`, `apps/web/.env.local`):

```bash
cp .env.example .env
```

Cập nhật các biến quan trọng trong `.env`:
- `DATABASE_URL` & `DIRECT_URL`: Chuỗi kết nối PostgreSQL / Supabase
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Secret ký JWT
- `NEXT_PUBLIC_API_URL`: Mặc định `http://localhost:4000/api`
- `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` *(tùy chọn)*: Nếu để trống, hệ thống tự động dùng lưu trữ local tại `apps/api/uploads` với Signed URL bảo mật.

### 3. Cài đặt dependencies & khởi tạo Database

```bash
npm install          # tự chạy prisma generate sau khi cài
npm run prisma:migrate
npm run prisma:seed
```

Chỉ dùng **npm**. Lệnh `pnpm install` / `yarn` sẽ bị chặn vì chúng dựng `node_modules` khác cấu trúc và bỏ qua bước tạo Prisma Client, khiến API không khởi động được.

### 4. Chạy môi trường Development

```bash
# Chạy đồng thời cả API (port 4000) và Web (port 3000)
npm run dev

# Hoặc chạy riêng lẻ:
npm run dev:api
npm run dev:web
```

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:4000/api
- **Swagger API Docs**: http://localhost:4000/api/docs

Nếu báo `EADDRINUSE` (cổng 3000/4000 đang bị chiếm bởi server cũ chưa tắt hẳn), chạy trong PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 3000,4000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

Không chạy `npm run build` khi `npm run dev` đang chạy: cả hai dùng chung thư mục `apps/web/.next` và sẽ làm hỏng cache (trang mất CSS). Nếu đã lỡ, tắt dev, xóa `apps/web/.next` rồi chạy lại.

### 5. Kiểm tra & định dạng code

```bash
npm test             # unit test luật nghiệp vụ (chấm quiz, hạn giờ, sĩ số lớp, hoàn thành module)
npm run format       # định dạng toàn bộ code bằng Prettier
```

### 6. Build Production

```bash
npm run build
```

---

## Tài khoản Seed kiểm thử

Tất cả tài khoản mẫu dùng chung mật khẩu: **`Password@123`**

| Vai trò | Email | Mô tả |
|---|---|---|
| **ADMIN + HR_ADMIN + MENTOR** | `admin@lighthuman.vn` | Một người quản trị toàn bộ: hệ thống, khóa học, nhân sự, lớp training, báo cáo, chấm bài, đánh giá KPI, điểm danh; là mentor của các học viên |
| **LEARNER** | `hocvien1@lighthuman.vn` | Học viên 1 (được giao chương trình Onboarding & Headhunter) |
| **LEARNER** | `hocvien2@lighthuman.vn` | Học viên 2 |
