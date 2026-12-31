# Light Human LMS — Backend API

Backend API cho hệ thống Quản lý Đào tạo Nội bộ **Light Human**, sử dụng **NestJS 11**, **Prisma ORM** và **PostgreSQL (Supabase)**.

## Cấu trúc thư mục

```text
backend/
├── prisma/
│   ├── schema.prisma          # Prisma schema
│   ├── seed.ts                # Dữ liệu mẫu (tài khoản, 6 chặng Headhunter, lớp training)
│   ├── headhunter-content.ts  # Nội dung bài học Headhunter
│   └── migrations/            # Lịch sử migration
├── src/
│   ├── main.ts                # Entry point (prefix /api, Swagger /api/docs, port 4000)
│   ├── app.module.ts
│   ├── common/                # Config secrets, decorators, guards
│   ├── prisma/                # PrismaService & PrismaModule
│   └── modules/               # auth, users, departments, programs, progress, quizzes,
│                              # assignments, training-sessions, media, notifications,
│                              # reports, settings, audit
├── test/                      # Unit tests (Jest)
├── .env.example               # Mẫu biến môi trường
└── package.json
```

## Cài đặt & Chạy Local

1. Sao chép `.env.example` thành `.env` (hoặc bổ sung biến từ `.env.example` vào `.env` hiện có):
   - `DATABASE_URL` & `DIRECT_URL`: Chuỗi kết nối PostgreSQL / Supabase
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Secret ký JWT
   - `API_PORT`: Mặc định `4000`
   - `CORS_ORIGIN`: Mặc định `http://localhost:3000`

2. Cài dependencies, chạy migration & seed:
   ```bash
   npm install          # tự động chạy prisma generate
   npm run prisma:migrate
   npm run prisma:seed
   ```

3. Chạy server development:
   ```bash
   npm run dev          # hoặc npm run start:dev
   ```
   - **API Base URL**: http://localhost:4000/api
   - **Swagger Docs**: http://localhost:4000/api/docs

4. Kiểm thử & Build:
   ```bash
   npm test             # unit tests (Jest)
   npm run build        # build production ra dist/
   npm run start:prod   # chạy bản production
   ```
