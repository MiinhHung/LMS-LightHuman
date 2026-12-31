# Tài khoản mẫu (dùng khi phát triển và chạy thử)

Ba tài khoản này từng hiện ở trang đăng nhập (mục "Tài khoản dùng thử nhanh", đã gỡ ngày 31/12/2026).

| Người dùng | Email | Mật khẩu | Vai trò |
| --- | --- | --- | --- |
| Quản trị | `admin@lighthuman.vn` | `Password@123` | ADMIN, HR_ADMIN, MENTOR |
| Học viên 1 | `hocvien1@lighthuman.vn` | `Password@123` | LEARNER |
| Học viên 2 | `hocvien2@lighthuman.vn` | `Password@123` | LEARNER |

## Cần nhớ

- Tài khoản do `backend/prisma/seed.ts` tạo (`cd backend && npm run prisma:seed`). Nếu ai đó đã đổi mật khẩu trong hệ thống thì dùng mật khẩu mới.
- Gỡ nút khỏi trang đăng nhập **không** khóa các tài khoản này. Trước khi đưa lên môi trường thật, hãy đổi mật khẩu hoặc khóa chúng ở Quản trị > Nhân viên.
- `admin@lighthuman.vn` cũng đang là địa chỉ liên hệ HR hiện trong thông báo "Quên mật khẩu" và trang đăng ký.
