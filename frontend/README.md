# Light Human LMS — Frontend (Next.js)

Giao diện web cho hệ thống Quản lý Đào tạo Nội bộ **Light Human**, sử dụng **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4** và **`@phosphor-icons/react`**.

> Phần Backend API (NestJS + Prisma) chạy riêng tại thư mục `../backend`.

## Cấu trúc thư mục

```text
frontend/
├── public/images/         # Logo thương hiệu Light Human
├── src/
│   ├── app/               # Các trang App Router (học viên & app/admin/* quản trị)
│   ├── components/
│   │   ├── layout/        # AppShell (sidebar, điều hướng, phân quyền hiển thị)
│   │   ├── brand/         # Logo & Book components
│   │   ├── home/          # CompanyFeed, VideoCard
│   │   ├── ui/            # StatusBadge, ConfirmDialog, layout...
│   │   └── course/        # LessonNotes
│   └── lib/               # api.ts (gọi Backend API), auth-context.tsx, shared.ts, brand-content.ts
├── .env.example           # Mẫu biến môi trường (NEXT_PUBLIC_API_URL)
├── next.config.ts
└── package.json
```

## Chạy Local

1. Cài dependencies:
   ```bash
   npm install
   ```

2. Cấu hình biến môi trường (tùy chọn, mặc định trỏ tới `http://localhost:4000/api`):
   ```bash
   cp .env.example .env.local
   ```

3. Chạy server development:
   ```bash
   npm run dev
   ```
   - **URL**: http://localhost:3000

4. Kiểm tra & Build Production:
   ```bash
   npm run typecheck
   npm run format:check
   npm run build
   npm run start
   ```

