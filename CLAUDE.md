# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Tổng quan

Light Human LMS là nền tảng đào tạo nội bộ (hội nhập văn hóa, lộ trình Headhunter, lớp Training). Repo gồm **hai dự án npm độc lập**, không dùng workspace, nên mọi lệnh cài đặt, build và test phải chạy bên trong thư mục con. `package.json` ở gốc chỉ có `concurrently` để `npm run dev` chạy backend và frontend cùng lúc; đừng cài thư viện của hai dự án ở gốc.

- `backend/`: API NestJS 12 + Prisma 6 + PostgreSQL (Supabase), cổng 4000, prefix `/api`.
- `frontend/`: Next.js 16 (App Router) + React 19 + Tailwind CSS v4, cổng 3000.

Mã nguồn trước đây nằm ở `apps/api` và `apps/web`; vài comment cũ còn nhắc đường dẫn đó.

Quy ước ngôn ngữ: giao diện, thông báo lỗi API (`throw new ...Exception('...')`), nội dung notification và dữ liệu seed viết bằng **tiếng Việt**; comment trong code viết bằng tiếng Anh.

## Lệnh thường dùng

Chỉ dùng **npm** (backend có script `preinstall` chặn pnpm/yarn). Cả hai dự án đều không có ESLint; Prettier là công cụ định dạng duy nhất.

### Backend (`cd backend`)

```bash
npm install               # tự chạy prisma generate
npm run dev               # nest start --watch, bắt buộc có file .env
npm run build             # nest build -> dist/ (cũng là bước kiểm tra kiểu)
npm run start:prod        # node dist/main
npm test                  # jest --runInBand
npx jest test/business-rules.spec.ts      # chạy một file test
npx jest -t "isSessionFull"               # chạy theo tên test
npm run format:check      # prettier (npm run format để sửa)
npm run prisma:migrate    # prisma migrate dev (sau khi sửa schema.prisma)
npm run prisma:deploy     # prisma migrate deploy
npm run prisma:seed       # tsx prisma/seed.ts, idempotent (upsert)
```

- API: http://localhost:4000/api, Swagger: http://localhost:4000/api/docs
- Tài khoản seed (mật khẩu `Password@123`): `admin@lighthuman.vn` (giữ cả ba vai trò ADMIN + HR_ADMIN + MENTOR), `hocvien1@lighthuman.vn`, `hocvien2@lighthuman.vn`.

### Frontend (`cd frontend`)

```bash
npm install
npm run dev               # next dev -p 3000
npm run typecheck         # tsc --noEmit
npm run format:check      # prettier cho src/**/*.{ts,tsx,css}
npm run build && npm run start
```

Frontend không có test.

### Biến môi trường

- `backend/.env` (mẫu ở `.env.example`): `DATABASE_URL` là transaction pooler của Supabase (cổng 6543, `pgbouncer=true&connection_limit=10`) dùng lúc chạy, đừng hạ `connection_limit` về 1 vì vài trang tải cùng lúc sẽ hết kết nối (P2024) và trả 500; `DIRECT_URL` (cổng 5432) dùng cho `prisma migrate`.
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: ngoài production có giá trị dev mặc định; khi `NODE_ENV=production` thì bắt buộc, tối thiểu 32 ký tự, nếu thiếu app dừng ngay lúc khởi động (`src/common/config/secrets.ts`).
- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` để trống thì file upload rơi về thư mục `backend/storage/`.
- Frontend chỉ có `NEXT_PUBLIC_API_URL` (mặc định `http://localhost:4000/api`).

## Kiến trúc backend

### Xác thực và phân quyền

- `JwtAuthGuard` và `RolesGuard` đăng ký dạng `APP_GUARD` trong `app.module.ts`: **mọi route đều cần JWT** trừ khi gắn `@Public()`; giới hạn vai trò bằng `@Roles(...)`. Lấy người dùng hiện tại bằng `@CurrentUser('id')` / `@CurrentUser('roles')` (`src/common/decorators/auth.decorators.ts`).
- `JwtStrategy.validate` đọc lại user từ DB ở mỗi request, nên vai trò luôn mới và tài khoản bị khóa mất quyền ngay.
- Bốn vai trò: `ADMIN`, `HR_ADMIN`, `MENTOR`, `LEARNER`. Bảng `Permission` / `RolePermission` có trong schema và seed nhưng **không được kiểm tra ở đâu cả**; phân quyền thực tế chỉ dựa trên vai trò.
- Kiểm tra theo dữ liệu nằm trong service: nhóm "privileged" (ADMIN/HR_ADMIN/MENTOR) thấy bản nháp và đáp án; Mentor chỉ chấm bài và đánh giá KPI cho học viên có `EmployeeProfile.managerId` trỏ về mình; chỉ ADMIN mới gán được vai trò ADMIN.
- Sửa, khóa và đặt lại mật khẩu đi qua `accountChangeProblem` (`users.rules.ts`): chỉ ADMIN được đụng tài khoản ADMIN; không ai tự khóa mình hay tự gỡ vai trò ADMIN/HR_ADMIN của mình. Đặt lại mật khẩu thu hồi mọi refresh token của người đó (access token đang có vẫn sống tới khi hết hạn; khóa tài khoản mới cắt ngay).
- Giới hạn đăng nhập (`auth.rules.ts`, bộ đếm trong bộ nhớ): 5 lần sai cho mỗi cặp IP + email và 30 lần sai cho mỗi IP trong 15 phút. Đăng nhập đúng chỉ xóa bộ đếm của chính email đó, đừng đổi thành xóa theo IP (người có tài khoản sẽ dò được mật khẩu người khác).
- Giới hạn chung (`RateLimitGuard`, 300 request/phút cho mỗi tài khoản, trả 429 kèm `Retry-After`) phải đăng ký sau `JwtAuthGuard` vì đếm theo `user.id`; route `@Public()` không được tính, nên route công khai mới có ghi dữ liệu phải tự giới hạn. Đổi mật khẩu: 5 lần sai mật khẩu hiện tại trong 15 phút cho mỗi tài khoản. Các bộ đếm dùng chung hàm thuần ở `src/common/rate-limit.ts`, nằm trong bộ nhớ nên mất khi khởi động lại và không dùng chung giữa nhiều tiến trình.
- Đổi refresh token và thu hồi toàn bộ token đều chạy trong transaction có khóa dòng `User` (`FOR NO KEY UPDATE`), để lượt đổi đang dở không cấp được token mới sau khi đã thu hồi; giữ khóa này khi sửa hai luồng đó. Tài khoản bị khóa chỉ được báo sau khi mật khẩu đúng.
- Học viên chỉ bắt đầu được quiz mà trang khóa học cho họ thấy (`quizAccessProblem` trong `quizzes.rules.ts`). Sửa quy tắc hiển thị ở `getCourseDetail` thì sửa cả hàm này. Sửa ngưỡng KPI của khóa chỉ dành cho ADMIN, HR_ADMIN; Mentor chỉ đánh giá KPI.
- Mật khẩu có một quy tắc duy nhất ở `src/common/validation/password.ts` (8–12 ký tự, có số và ký tự đặc biệt), áp dụng cho đăng nhập, tự đổi, tạo, đặt lại và nhập file; mật khẩu mặc định khi nhập file là `Human@2026`. Đổi quy tắc thì sửa cả `frontend/src/lib/password.ts`. `LoginDto` kiểm tra quy tắc này trước khi so mật khẩu, nên mật khẩu đặt sai quy tắc sẽ không bao giờ đăng nhập được.

### Đăng ký tài khoản

`modules/account-requests`: `POST /account-requests` là route công khai, giới hạn 20 lần/giờ mỗi IP (bộ đếm trong bộ nhớ); duyệt và từ chối (ADMIN, HR_ADMIN) ở Nhân viên > Chờ duyệt (`/admin/users?tab=requests`). Duyệt thì tạo tài khoản `LEARNER`. Ba điều phải giữ: câu trả lời khi gửi giống nhau dù email đã tồn tại (không dò được ai có tài khoản); yêu cầu đang `PENDING` không bị gửi đè (nếu đè được thì người khác đổi được mật khẩu trước khi HR duyệt); `passwordHash` bị xóa khi đã duyệt hoặc từ chối. Đăng nhập bằng email chưa có tài khoản nhưng đúng mật khẩu của yêu cầu đang chờ thì báo "đang chờ Admin duyệt".

### Tổ chức module

- Mỗi module trong `src/modules/<tên>/` gồm controller, service, `dto/` và tùy chọn `<tên>.rules.ts`.
- `PrismaModule`, `AuditModule`, `SettingsModule`, `NotificationsModule` là `@Global()`: inject thẳng, không cần import. `ProgressModule` được `QuizzesModule`, `AssignmentsModule` và `ProgramsModule` import.
- File `*.rules.ts` chứa hàm thuần (chấm điểm, hết giờ, hoàn thành module, đủ chỗ...). Đây là **phần duy nhất có unit test** (`backend/test/*.spec.ts`); không có test chạm DB. Logic nghiệp vụ mới nên viết dạng hàm thuần ở đây rồi test.
- Jest không nạp được `@nestjs/common` và `@nestjs/swagger` (chỉ có ESM), nên file được unit test không import chúng; test cần DTO thì `jest.mock('@nestjs/swagger', ...)`.
- File nhập nhân viên đọc qua `readImportRows`: CSV được tự giải mã UTF-8 (có hoặc không BOM), nếu để thư viện `xlsx` tự đoán thì tiếng Việt bị vỡ. Hàm trả `null` khi không đọc được tệp; email từng dòng kiểm bằng `importEmailProblem`, cùng quy tắc với đăng nhập.
- Giá trị trạng thái trong file báo cáo viết bằng tiếng Việt (`reports.rules.ts`), khớp với nhãn của `StatusBadge`.
- `ValidationPipe` bật `whitelist: true`: thuộc tính trong DTO không có decorator class-validator sẽ **bị loại bỏ âm thầm**. Thêm field vào DTO thì phải gắn decorator. Mọi form đều đã có DTO; chỉ còn `PATCH /training-sessions/registrations/:regId` (service tự kiểm tra) và `refreshToken` khi đăng xuất là không. Endpoint mới cũng phải dùng DTO, đừng nhận `any` hay kiểu inline.
- Kiểm tra ngày (`IsDateText`), giờ (`IsTimeText`) và trần số nguyên (`MAX_INT`) dùng chung ở `src/common/validation/fields.ts`. Trong DTO của PATCH, cột bắt buộc dùng `@ValidateIf(isProvided('tên'))` thay cho `@IsOptional()`, vì `@IsOptional()` cho `null` lọt qua (điểm đạt thành 0, ngày học thành 1970). Quy tắc cần dữ liệu đã lưu nằm ở hàm thuần: `scoreProblem` (điểm 0 đến điểm tối đa), `classHoursProblem` (giờ kết thúc sau giờ bắt đầu).
- Tên bắt buộc dùng `@IsFilled('Tên ...')` (chặn chuỗi rỗng và toàn dấu cách); ngày hoặc id được phép để trống dùng `@ValidateIf(hasValue('tên'))`, và service đổi `''` thành `null` trước khi ghi.
- Hai lưới an toàn gắn trong `main.ts`: `NullBytePipe` từ chối ký tự `U+0000` trong body, query và tham số route (PostgreSQL không lưu được nên sẽ ra 500); `DatabaseExceptionFilter` đổi lỗi Prisma `P2002` / `P2003` / `P2025` thành 409 / 400 / 404 tiếng Việt (`src/common/database-problem.ts`), dòng `[Database]` ở terminal cho biết cột hay ràng buộc nào. Lưới này không thay cho kiểm tra trong service: việc ghi nhiều dòng phải kiểm tra trước vòng lặp, như `assignCourse`.
- Câu báo lỗi nhập liệu được viết tiếng Việt ở một chỗ: `src/common/validation/messages.ts` (gắn vào `exceptionFactory` của `ValidationPipe`). Thêm field mà người dùng tự nhập thì thêm tên tiếng Việt của nó vào `LABELS`; field kỹ thuật (id, cờ, vị trí video) để ngoài thì họ nhận một câu chung. `message` tự viết trong DTO được ưu tiên và phải là tiếng Việt có dấu, vì câu không dấu bị coi là câu tiếng Anh của class-validator. Câu gốc kèm đường dẫn field hiện ở terminal backend, dòng `[Validation]`.
- Trong controller, route chữ cố định (`my`, `submissions`, `kpi/...`) phải khai báo trước route `:id`.

### Mô hình dữ liệu (`backend/prisma/schema.prisma`)

`LearningProgram` (ONBOARDING | KNOWLEDGE) → `Course` → `Module` → `Lesson` (VIDEO | PDF), `Quiz`, `Assignment`.

Dễ nhầm tên:

- `CourseAssignment` = việc **giao khóa học** cho một nhân viên (unique theo `courseId + userId`), lưu `progressPct`, `status`, `deadline`.
- `Assignment` = **bài thực hành** trong một module; học viên nộp `AssignmentSubmission`, mentor chấm bằng `MentorReview`.
- `KpiTemplate` / `KpiEvaluation` gắn theo khóa học (KPI Headhunter).

Học viên chỉ thấy khóa `PUBLISHED` mà mình được giao hoặc khóa có `isMandatory = false`. Khóa nháp hoặc đã lưu trữ không hiện trong danh sách nào của học viên (khóa học, bài kiểm tra, bài thực hành, tiến độ), kể cả khóa đã hoàn thành. Khóa không bắt buộc thì học viên chưa được giao vẫn làm quiz và nộp bài thực hành được (`practiceAccessProblem`).

Xóa mềm: `DELETE /courses/:id` chỉ chuyển trạng thái sang `ARCHIVED`; `Module` và `Lesson` dùng cờ `isArchived` (khôi phục bằng PATCH `isArchived: false`). Mọi truy vấn nội dung học phải lọc `isArchived: false`, và với học viên thêm `isPublished: true`. Không xóa được câu hỏi đã có câu trả lời, phương án của câu hỏi đó, hay bài thực hành đã có bài nộp.

### Tính tiến độ

`ProgressService.recalculateCourseAssignment(userId, courseId)` là nơi duy nhất ghi `CourseAssignment.progressPct` và `status`. **Phải gọi lại hàm này sau mọi thay đổi ảnh hưởng tới việc hoàn thành** (ghi tiến độ bài học, chấm quiz, chấm bài thực hành). Thêm, ẩn, lưu trữ hay đổi cờ bắt buộc của module, bài học, quiz, bài thực hành thì gọi `recalculateCourseLater(courseId)`: chạy nền cho người đã có hoạt động và chưa hoàn thành, người đã hoàn thành giữ nguyên. Giao khóa thì chờ `recalculateCourse` xong mới trả lời.

- Tiến độ = số module bắt buộc đã xong / tổng module bắt buộc (không có module bắt buộc thì tính trên tất cả).
- Module xong khi mọi bài học bắt buộc `COMPLETED`, mọi quiz bắt buộc đã đạt, mọi bài thực hành bắt buộc `PASSED`.
- `OVERDUE` chỉ được ghi khi hàm này chạy (không có cron), và vẫn còn đó sau khi gia hạn. Vì vậy báo cáo tự suy ra quá hạn từ `deadline`; quy tắc quá hạn và danh sách "cần theo dõi" (quá hạn hoặc dưới 50%, gấp nhất trước) nằm ở `reports.rules.ts`. Quá hạn và "cần theo dõi" chỉ tính tài khoản đang mở trên khóa `PUBLISHED` (`isStillStudying`); tổng lượt giao và tỷ lệ hoàn thành thì đếm cả. File xuất tiến độ ghi trạng thái theo `reportedProgressStatus`, không dùng giá trị lưu.
- Video: client gửi heartbeat mỗi 5 giây; server giới hạn `watchedSeconds` tăng tối đa bằng thời gian thực × 2 + 10 giây để chống gian lận. Client cộng thời gian theo đồng hồ của video (`timeupdate`, `components/course/watch-time.ts`) chứ không theo giờ thật, nên xem nhanh vẫn được tính đủ, còn tua thì không tính; số server đã lưu được lấy lại từ câu trả lời của heartbeat, vì trang khóa học có thể đã cũ. PDF: gọi `pdf-open` rồi `confirm`.
- Video có tệp tải lên chỉ hoàn thành bằng cách xem, `confirm` bị từ chối (`confirmProblem`). Thời lượng do server đọc từ tệp MP4/MOV lúc upload (`mp4DurationSeconds`); link dán ngoài, tệp webm/ogg và video tải lên trước khi có việc này vẫn dựa vào số trình duyệt gửi.

### Cấu hình hệ thống

Ngưỡng nghiệp vụ không viết cứng trong code mà đọc từ bảng `SystemSetting` qua `settingsService.getNumber/getBoolean(key, fallback)`. Danh sách key hợp lệ nằm ở `settings.constants.ts` (`DEFAULT_SYSTEM_SETTINGS`) và **được chép tay sang** `frontend/src/lib/shared.ts`; thêm key thì sửa cả hai nơi, rồi khai báo vào một nhóm trong `frontend/src/app/admin/settings/_components/settings.ts`, nếu không trang Cài đặt không hiện. API không kiểm tra giá trị, form tự kiểm tra.

### Quiz

- Khi bắt đầu, lượt làm bài lưu thứ tự câu hỏi/phương án đã xáo và điểm từng câu vào `questionOrderJson`. Nộp bài, chấm tự luận và xem lại đều theo bản này (`attemptQuestions`), nên sửa đề không đổi lượt đã bắt đầu; lượt cũ không lưu điểm thì chấm theo đề hiện tại.
- Giới hạn thời gian được kiểm tra ở server, cộng 120 giây ân hạn; lượt quá giờ được chấm như không có câu trả lời và vẫn tính là một lượt. Bấm bắt đầu khi còn lượt mở đã quá giờ thì server nộp lượt đó và trả kết quả, không tạo lượt mới.
- Trắc nghiệm chấm theo kiểu khớp chính xác tập đáp án. Bài có câu tự luận chuyển `PENDING_REVIEW`, `passed = null` cho tới khi được chấm tay.
- **Không trả `isCorrect` cho học viên**: `formatAttemptForLearner` lọc đáp án và giải thích theo `showAnswerPolicy`; `getCourseDetail` chỉ kèm câu hỏi cho nhóm privileged. Đáp án chỉ mở khi `canRevealAnswers` cho phép (xét mọi lượt của quiz; `AFTER_MAX_ATTEMPTS` đóng khi còn lượt đang làm). Chưa mở thì ẩn cả đúng/sai từng câu trắc nghiệm (`hideAnswerResults`), còn lại tổng điểm và điểm tự luận.
- Lượt làm thêm lưu ở `extraAttemptsGranted` của lượt gần nhất, là số cộng dồn; số lượt cho phép = `maxAttempts` + giá trị lớn nhất của trường này (`extraAttemptsTotal`).

### Lớp Training

Mọi thao tác đếm chỗ hoặc đổi trạng thái đăng ký phải chạy trong transaction, gọi `lockSession()` (`SELECT ... FOR UPDATE`) rồi `rebalanceSeats()` để đẩy người trong danh sách chờ lên và đồng bộ trạng thái `OPEN`/`FULL`. Code mới chạm vào đăng ký phải đi qua hai hàm này. Lớp cần duyệt thì người trong danh sách chờ được đẩy sang chờ duyệt (`PENDING`), không tự xác nhận (`waitlistPromotion`). Học viên không thấy lớp `DRAFT` kể cả khi lọc theo trạng thái. Không tạo lớp, dời lớp hay mở đăng ký vào ngày đã qua (`classDateProblem`); lớp cũ vẫn sửa nội dung, hoàn tất và hủy được. Lớp đã qua ngày cũng từ chối đăng ký mới (`classSignupProblem`), lớp trong ngày vẫn nhận. `startTime` / `endTime` là chuỗi `"HH:mm"`, còn `sessionDate` là `DateTime`.

`GET /training-sessions/:id` trả cả email người đăng ký và ghi chú điểm danh nên chỉ Admin, HR, Mentor gọi được; học viên dùng danh sách và `/training-sessions/my` (route `my` phải đứng trước `:id`). Bảng chi tiết lớp của học viên dùng cặp class `.sheet-right` / `.sheet-backdrop`: `animationend` của hiệu ứng đóng là lúc gỡ bảng khỏi trang, nên bản giảm chuyển động phải là hiệu ứng mờ ngắn, không được đặt `animation: none`. Lớp đã qua ngày vẫn ở trạng thái `OPEN`/`FULL` trong DB (không có cron), và `reviewRegistration` không chặn lớp đã hủy, giao diện tự ẩn nút duyệt.

### Media

Upload đi qua `POST /media/upload?kind=video|pdf|submission`, lưu lên Supabase Storage nếu có cấu hình, ngược lại lưu ở `backend/storage/` với bucket `local-storage`. File không bao giờ công khai: client gọi `GET /media/:id/signed-url` (có kiểm tra quyền) để nhận URL ký của Supabase, hoặc URL `/media/:id/stream` ký HMAC bằng JWT access secret, hết hạn sau 1 giờ. Quyền xem xét cả bài học dùng tệp làm nội dung chính lẫn tệp đính kèm. Tên tệp tiếng Việt đến ở dạng latin1 nên phải qua `decodeFileName`.

Tệp upload nằm trong RAM, nên route nhận tệp phải dùng `LimitedFileInterceptor(() => số MB)` (`src/common/interceptors/`) thay cho `FileInterceptor`: nó ngừng lưu ngay khi tệp vượt giới hạn và trả 413. Giới hạn theo loại tệp ở `media.rules.ts` (đọc từ `MAX_*_SIZE_MB`), file nhập nhân viên tối đa 5 MB. Quyền theo `kind` do `UploadGuard` kiểm tra trước khi đọc nội dung; đừng chuyển vào controller, vì lúc đó tệp đã nằm trong RAM.

### Log, audit và thông báo

`requestLogger` (`src/common/middleware/`, gắn trong `main.ts` sau CORS) ghi ra terminal mỗi request một dòng `POST /api/auth/login 401 85ms user=<id>`: 5xx mức error, 4xx mức warn, bỏ query vì có thể chứa chữ ký tệp và email, bỏ nhịp xem video thành công. Dạng dòng log nằm ở hàm thuần `src/common/request-log.ts`; đừng ghi body hay header vào đó.

Đăng nhập sai ghi `AUTH_LOGIN_FAILED` không có `actorId` (chưa ai chứng minh mình là ai), email và lý do nằm trong `metadata`; lần sai làm khóa thì có `blocked: true`. Những lần thử khi đang bị khóa cố ý không ghi, để kẻ dò mật khẩu không làm đầy bảng.

Thao tác ghi dữ liệu đều gọi `auditService.log(...)` (hàm này không bao giờ ném lỗi). Thông báo chỉ có trong ứng dụng, tạo ngay trong service; `linkUrl` là đường dẫn của frontend (ví dụ `/courses/:id`, `/quizzes/attempts/:id`).

## Kiến trúc frontend

- **Next.js 16 có thay đổi phá vỡ so với kiến thức cũ.** Theo `frontend/AGENTS.md`: đọc hướng dẫn liên quan trong `frontend/node_modules/next/dist/docs/` trước khi viết code Next, và chú ý cảnh báo deprecation. Khối nội dung trong `AGENTS.md` do `next dev` tự ghi lại, đừng xóa.
- Mọi trang là client component (`'use client'`), tải dữ liệu bằng `apiFetch` trong `useEffect`. Không có server data fetching, API route hay middleware.
- `src/lib/api.ts`: token lưu ở `localStorage`, `apiFetch` tự gắn Bearer token, gặp 401 thì thử refresh một lần rồi gọi lại, và ném `ApiError` với thông báo tiếng Việt từ backend. **Không hiện mã trạng thái cho người dùng** (yêu cầu của người dùng): `failureText` thay lỗi 5xx và câu tiếng Anh của NestJS ("Unauthorized", "Cannot GET ...") bằng câu tiếng Việt, nhận ra nhờ câu không có dấu, nên thông báo lỗi của backend phải viết tiếng Việt có dấu. `ApiError.status` chỉ để code rẽ nhánh; không thêm `console.*` vào frontend. Các tab xếp hàng khi đổi token (`navigator.locks`); đăng xuất đi qua `endSession()` để thu hồi được refresh token kể cả khi access token đã hết hạn. `apiUploadFile` và `apiDownloadFile` dùng cho upload có tiến trình và tải file Excel.
- `AuthProvider` (`src/lib/auth-context.tsx`) cung cấp `user`, `isAdminOrHr`, `isMentor`, `unreachable`. Token chỉ bị xóa khi `/auth/me` trả 401; lỗi mạng hoặc 5xx giữ nguyên phiên và `AppShell` hiện màn hình "Chưa kết nối được máy chủ". **Mỗi trang tự bọc trong `<AppShell>`**; `AppShell` chuyển hướng người chưa đăng nhập, nhận `requireAdmin` / `requireMentor` để chặn trang quản trị, và chứa danh sách menu. Thêm trang mới thì bọc `AppShell` và thêm mục vào `userNavItems` (học viên, menu ngang) hoặc `adminNavGroups` (quản trị, cột trái từ `lg`, nằm trong menu mở ra trên màn hình nhỏ hơn) trong `AppShell.tsx`. Chặn ở frontend chỉ phục vụ trải nghiệm; bảo vệ thật là `@Roles` ở backend.
- Kiểu dữ liệu: response phần lớn là `any`. Enum và nhãn tiếng Việt chép tay ở `src/lib/shared.ts`, nhãn trạng thái ở `STATUS_MAP` trong `components/ui/StatusBadge.tsx`; đổi enum Prisma thì cập nhật cả hai.
- Khóa module theo `unlockNextOnPass` chỉ được tính ở client (`isModuleLocked` trong `components/course/course-outline.ts`); backend chỉ kiểm tra `requireLessonsBeforeQuiz` khi bắt đầu quiz.
- Thành phần dùng chung: `components/ui/layout.tsx` (PageHeader, Panel, EmptyState, StatTile, Tabs), `useConfirmDialog()` thay cho `window.confirm` / `window.prompt`, `app/admin/_components/ui.tsx` (hằng class, Field, Modal, Toolbar, Notice). **Bảng ở trang quản trị**: bọc trong `tableWrapCls`; khi khung chứa hẹp hơn 768px (đo bằng container query `@container/table`, không theo màn hình) mỗi dòng tự thành khối "nhãn - giá trị", nên mọi `<td>` sau ô đầu phải có `data-label="<tên cột>"` (nội dung gồm nhiều phần thì bọc trong một thẻ), ô chứa nút thì gắn `data-actions=""`. Ô nhập dùng chung (`TextField`, `TextArea`, `SelectField`, `CheckField`) ở `app/admin/_components/fields.tsx`.
- Giao diện: Tailwind v4 không có `tailwind.config`; token màu và font khai báo trong `@theme` của `src/app/globals.css` (navy, gold, paper, ink, muted, success/danger/warn...), kèm các class `.btn-primary`, `.btn-secondary`, `.card-editorial`, `.type-display`, `.type-figure`. Icon lấy từ `@phosphor-icons/react`. Ngoài ra còn có component shadcn/base-ui (`components/ui/*`, icon lucide) do bổ sung về sau.
- **Font**: Bricolage Grotesque (tiêu đề, `.type-display`), Be Vietnam Pro (nội dung, nút, form và cả số liệu `.type-figure`), nạp bằng `next/font/google` trong `app/layout.tsx`. Bộ font khai báo ở ba nơi phải sửa cùng lúc: `layout.tsx`, `@theme` trong `globals.css`, và `src/themes/lighthuman/lighthumanTheme.ts` (sau đó chạy `npx astryx theme build src/themes/lighthuman/lighthumanTheme.ts`). Font mới bắt buộc có subset `vietnamese`; không đặt tên biến font là `--font-sans` vì sẽ ghi đè token. Người dùng đã yêu cầu bỏ font đơn cách (JetBrains Mono) khỏi giao diện: số liệu dùng font chữ của trang kèm `tabular-nums`, không dùng `font-mono`.
- **Astryx** (`@astryxdesign/core`, theme `lighthuman` kế thừa neutral, dùng StyleX) đã được cài bằng `astryx init`: `app/layout.tsx` import `reset.css` + `astryx.css` và bọc toàn app trong `<Theme>` lấy từ `src/astryx-themes.ts`. Quy tắc của Astryx (không dùng `<div>`, không dùng class Tailwind, không viết cứng hex/px) nằm ở `frontend/AGENTS.md` và **chỉ áp dụng cho trang hoặc component mới viết bằng Astryx**. Toàn bộ trang hiện có dựng bằng Tailwind và token `@theme`; đừng viết lại chúng sang Astryx nếu không được yêu cầu.
- Form xác thực và cài đặt tài khoản dùng chung `components/auth/AuthShell.tsx`, `components/ui/{Alert,PasswordInput,PasswordChecklist}.tsx`, `components/settings/*`, `lib/password.ts` (8–12 ký tự, có số và ký tự đặc biệt, khớp với `ChangePasswordDto`) và `lib/use-feedback.ts`. Trang `/register` gửi yêu cầu tới `POST /account-requests`; tài khoản chỉ được tạo khi Admin/HR duyệt. Ô ngày sinh là `components/ui/DatePicker.tsx` (gõ `dd/mm/yyyy` hoặc chọn trên lịch shadcn, giá trị `yyyy-mm-dd`). Component shadcn hiểu `--muted` là nền nhạt, còn `--color-muted` của app là màu chữ, nên chỗ nào dùng shadcn phải gán lại như `CALENDAR_THEME` trong file đó. `AuthShell` chia hai cột từ `lg`: form bên trái, bên phải là một tranh cắt giấy của trang chủ neo đáy (`art="login" | "register"`); nền cột tranh dùng token `--color-art-*` khớp với nền của tranh nên đổi tranh thì đổi cả token. `components/brand/AuthLogo.tsx` mở cánh logo một lần bằng `EmblemFan`. Lỗi nhập liệu hiện ngay dưới ô (`FieldError`) và đưa con trỏ về ô đó. Giao diện không hiện tài khoản dùng thử; tài khoản seed ghi ở `docs/tai-khoan-mau.md`.
- **Trang học** `app/courses/[id]/page.tsx` mở từng mục (bài học, bài thực hành, bài kiểm tra) theo tham số URL (`ITEM_PARAM`), đổi mục bằng `window.history.pushState` + `useSearchParams`. Danh sách mục, thứ tự và trạng thái khóa là hàm thuần trong `components/course/course-outline.ts`. Giao diện chia ra `Curriculum` / `CurriculumDrawer` (mục lục, ngăn kéo trên điện thoại), `LessonView`, `AssignmentView`, `QuizView`, `QuizRunner`, `LearnFooter`, `LearnArticle`. Câu trả lời đang làm dở lưu ở `localStorage` (`quiz-draft.ts`). `AssignmentSubmitForm` chỉ dùng trong `AssignmentView`, chọn tệp theo nhóm khai báo ở `components/course/submission-files.ts`. Đường dẫn video được `video-link.ts` phân loại: YouTube, Vimeo, Google Drive thì nhúng, tệp video thì phát bằng `<video>`, còn lại là nút mở trang ngoài kèm "Đánh dấu hoàn thành".
- **Tổng quan và các trang danh sách** (`/dashboard`, `/courses`, `/onboarding`, `/quizzes`, `/assignments`, `/training-sessions`) dùng chung kiểu danh sách trong `components/ui/list.tsx` (`List`, `ListRow`, `ProgressCount`, `DateBlock`, `ListSkeleton`, `LoadError`). `useMyCourses()` ghép `/progress/my` với `/assignments/my`; bài học tiếp theo, việc cần làm và thứ tự ưu tiên là hàm thuần trong `components/course/my-courses.ts`. `/courses` và `/onboarding` cùng dùng `CourseListPage`, tìm kiếm ngay trên trang vì tham số `search` của `GET /courses` không có tác dụng với học viên. Nhãn ngày và hạn chót lấy từ `lib/dates.ts`.
- **Tổng quan quản trị** `app/admin/page.tsx` ghép từ `app/admin/_components/AdminTasks.tsx`: "Việc cần xử lý" và "Lớp sắp tới" luôn tính trên toàn bộ dữ liệu, bộ lọc chỉ tác động phần "Kết quả đào tạo". Mỗi việc mở thẳng nơi xử lý qua `/admin/grading?tab=essays|assignments`, `/admin/training-sessions/<id>`, `/admin/courses/<id>?tab=learners`. Trang gọi `useSearchParams` phải bọc trong `<Suspense>`, nếu không `npm run build` báo lỗi.
- **Chấm bài** `app/admin/grading/`: danh sách bên trái, bài đang mở bên phải (dưới `xl` hiện từng phần), trạng thái nằm trên URL (`?tab=`, `?view=graded`, `?item=`). `GET /quizzes/pending-review` không kèm câu trả lời, nên `EssayGrading` tải thêm `GET /quizzes/attempts/:id`. Quy tắc tính phần trăm và đạt/chưa đạt trong `_components/grading.ts` chép theo `gradeEssayAttempt`, sửa một bên thì sửa cả hai. Còn điểm hoặc nhận xét chưa lưu thì hỏi trước khi rời trang; form trở về như lúc đầu thì gọi `onDraft(null)`.
- **Lớp Training (quản trị)** `app/admin/training-sessions/`: danh sách hai tab `Sắp tới` / `Đã diễn ra` (`?view=past`), mỗi lớp một trang `[id]` (chờ duyệt, điểm danh, danh sách chờ, đã hủy), tạo và sửa ở `new` và `[id]/edit`. Mentor chỉ điểm danh và xuất Excel. Điểm danh không chọn sẵn, mở từ ngày học, chỉ gửi người đã đổi; form sửa chỉ gửi trường đã đổi để không báo nhầm cho học viên là lớp đổi lịch. Nhãn "Đã diễn ra" suy từ ngày (`shownStatus` trong `_components/session.ts`). Hàm dùng chung với trình soạn khóa học nằm ở `app/admin/_components/`: `use-leave-guard.ts`, `use-notice.ts`, `people.ts`.
- **Trình soạn khóa học** `app/admin/courses/[id]/_components/` (bắt đầu đọc từ `CourseEditor.tsx`): ba tab `Nội dung` / `Học viên` / `Ngưỡng KPI` (`?tab=learners|kpi`); tab nội dung có mục lục bên trái (`EditorOutline`) và đúng một mục mở bên phải (`EditorPart`), dưới `xl` thì mục đang mở chiếm cả màn hình. Mục đang mở nằm trên URL (`?lessonId=`, `?assignmentId=`, `?quizId=`, `?moduleId=`, `?add=`, `?edit=`), đổi bằng `ctx.go()`. Các phần nhận `ctx: EditorCtx` (khóa học, `reload`, `reorder`, bản nháp, tải tệp, `notify`). Mỗi form dùng `useEditForm`: nội dung đang gõ nằm ở `ctx.drafts` nên chuyển mục không mất, và `useLeaveGuard` hỏi trước khi rời trang. Mỗi lần lưu đều tải lại cả khóa học. Phần không cần React là hàm thuần trong `course-editor.ts`, `question.ts`, `notes-format.ts`. `NotesField` chèn định dạng bằng `document.execCommand` để giữ được Ctrl+Z.
- **Nhân viên** `app/admin/users/`: danh sách ba tab (`?tab=departments`, `?tab=requests` là đăng ký chờ duyệt), tạo ở `new`, sửa ở `[id]`. Form sửa chỉ gửi trường đã đổi và xóa một trường bằng `null`. Phòng ban chỉ xóa được khi không còn ai.
- **Cài đặt** `app/admin/settings/`: `?tab=audit` là nhật ký; nhãn tiếng Việt của mã thao tác ở `_components/audit.ts`, thêm `auditService.log` với mã mới thì thêm nhãn ở đó.
- Trang quản trị tải dữ liệu bằng `useResource` (giữ dữ liệu cũ khi tải lại, bỏ phản hồi đến muộn) và phân trang bằng `Pager`, cả hai ở `app/admin/_components/`. Danh sách đang tải lại thì làm mờ (`opacity-60`) vì mỗi lần lọc mất vài giây với DB hiện tại. Nhóm trường trong form dài dùng `FieldGroup` (`fields.tsx`). Ô chọn có giá trị đã lưu nhưng danh sách tải sau thì bọc `withSaved`, nếu không trong lúc chờ ô hiện mục đầu tiên. Lưu xong không được xóa thứ người dùng gõ trong lúc đang gửi: form sửa dùng `editedSince` (`lib/edits.ts`), như điểm danh, hồ sơ nhân viên và cài đặt.
- `AppShell` có prop `bleed` để bỏ lề và giới hạn chiều rộng (trang học dùng). Lưới `lg:grid-cols-*` phải kèm `grid-cols-1`, nếu không chữ `truncate` sẽ làm trang tràn ngang trên điện thoại. `globals.css` trả lại `font`/`color: inherit` cho `<p>` trong `@layer reset` vì `reset.css` của Astryx ép mọi `<p>` về 14px màu đen; đừng xóa đoạn này.
- `Lesson.description` được `components/course/LessonNotes.tsx` hiển thị theo định dạng từng dòng: `## tiêu đề`, `- gạch đầu dòng`, `  - gạch con`, `> ghi chú/thực hành`, `! mục tiêu`. Nội dung seed ở `backend/prisma/headhunter-content.ts` viết theo định dạng này.
- Nội dung giới thiệu công ty (trang chủ, trang đăng nhập) nằm ở `src/lib/brand-content.ts`.
- **Trang chủ** `/` (công khai, `<AppShell allowPublic>`) ghép từ `components/home/`: `TrainingMenu` (danh mục bên trái; khách thấy chủ đề, người đã đăng nhập thấy khóa của mình), `HomeCarousel` (3 slide bên phải), `OnboardingSteps`, `CompanyFeed`, `AccountNotice`. Người dùng đã chọn giữ bố cục cổng LMS này, không đổi sang kiểu landing page. Trong lúc `useAuth().loading`, trang không được hiện nút "Đăng nhập". Slide tự chuyển khi animation CSS của `.home-carousel__timer` kết thúc, không dùng `setInterval`. Đoạn mở đầu `components/brand/LogoIntro.tsx` (dùng `EmblemFan` và `logo-dark.png`) gắn ở `app/layout.tsx`, chỉ chạy khi tải thẳng `/`, bỏ qua bằng click hoặc phím bất kỳ; logo mở xong thì mờ đi vào thẳng trang, người dùng đã yêu cầu bỏ hiệu ứng lật màu xanh. Chuyển động viết bằng CSS trong `globals.css` và phải có bản tĩnh cho `prefers-reduced-motion`. Nội dung ở `src/lib/home-content.ts` là **bản chép tay**, đổi lộ trình Headhunter thì sửa theo. Không đưa lên trang này thông tin mà bài kiểm tra hỏi tới. Ba ảnh slide trong `public/images/home/` (`hoi-nhap`, `headhunter`, `lop-training`, 1600 × 1200 webp) là tranh cắt giấy tạo bằng Canva theo yêu cầu của người dùng, thay cho ảnh chụp trước đó; khi thêm hoặc đổi ảnh thì giữ cùng phong cách, màu navy và vàng, tỉ lệ 4:3, chủ thể nằm trong ô vuông giữa ảnh vì khung hiển thị gần vuông trên máy tính.

## Git Workflow

Dự án ở giai đoạn đầu, hiện chỉ có 1 commit (`07d038e Light Human LMS: internal training platform`). Khi mở rộng team, đề xuất quy ước sau:

### Branch Strategy
- `main`: Branch ổn định, luôn deploy được production. Bảo vệ bằng branch protection rule (PR required, CI pass).
- `feature/<slug>`: Branch phát triển tính năng mới, tách từ `main`. Merge về `main` qua Pull Request.
- `fix/<slug>`: Branch sửa lỗi, tách từ `main` (hoặc `release/*` nếu có).
- `release/<version>` (tuỳ chọn): Branch chuẩn bị release, chỉ chứa fix nhỏ, bump version, changelog.

### Commit Convention (Conventional Commits)
```bash
<type>(<scope>): <mô tả ngắn tiếng Việt>

<mô tả chi tiết nếu cần> (tiếng Việt)

<footer> (Breaking changes, issue ref)
```

**Type phổ biến:**
| Type | Mục đích |
|------|----------|
| `feat` | Tính năng mới |
| `fix` | Sửa lỗi |
| `refactor` | Tái cấu trúc code (không đổi behavior) |
| `chore` | Cập nhật config, dependency, script, v.v. |
| `docs` | Chỉ sửa tài liệu/comment |
| `test` | Thêm/sửa test |
| `style` | Format code (prettier), không đổi logic |

**Scope**: tên module/thư mục chính (`auth`, `programs`, `quizzes`, `training-sessions`, `ui`, `api`, `shared`...)

**Ví dụ:**
```bash
feat(quizzes): thêm giới hạn thời gian làm bài với ân hạn 120s
fix(training-sessions): sửa lỗi rebalanceSeats khi waitlist rỗng
refactor(programs): tách logic tính tiến độ sang ProgressService
chore(deps): nâng cấp NestJS 11 → 11.0.1
```

### Pull Request
- Title tuân theo Conventional Commits.
- Mô tả PR: "Đổi gì", "Tại sao", "Test như thế nào" (manual/unit).
- Yêu cầu review ít nhất 1 người (CODEOWNERS nếu có).
- CI phải pass (lint, typecheck, test, build) trước khi merge.
- Squash merge vào `main`, xóa branch feature sau merge.

---

## CI/CD

**Hiện tại chưa có cấu hình CI/CD** (`.github/workflows/` trống, không có `.gitlab-ci.yml`).

### Đề xuất GitHub Actions (`.github/workflows/ci.yml`)
```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  backend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json
      - run: npm ci
      - run: npm run format:check
      - run: npm run build
      - run: npm test
      # - run: npx prisma migrate deploy (cần DATABASE_URL trong secrets)

  frontend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run format:check
      - run: npm run typecheck
      - run: npm run build
```

### Deploy Production (khi có infra)
- **Backend**: Deploy `dist/` lên server/container (Railway, Render, Fly.io, VPS...) với `NODE_ENV=production`, cấu hình `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` ≥ 32 chars, `DATABASE_URL` (Supabase pooled).
- **Frontend**: Deploy lên Vercel (khuyên dùng cho Next.js) hoặc build static/standalone. Cấu hình `NEXT_PUBLIC_API_URL` trỏ về backend production.
- **Database**: Chạy `prisma migrate deploy` trên `DIRECT_URL` (cổng 5432) trước khi deploy backend mới.

## Skill và plugin cho agent

Skill của dự án nằm ở `.claude/skills/` (Claude Code đọc) và có bản chép giống hệt ở `.agents/skills/` (Codex, Gemini và các agent khác đọc). Bảng mô tả từng skill nằm ở `AGENTS.md` ở gốc.

- Kỹ thuật chung: `clean-code`, `software-architecture`, `senior-fullstack`, `nextjs-best-practices`, `systematic-debugging`, `code-reviewer`, `web-performance-optimization`.
- Giao diện: `frontend-design`, `hallmark`, `hairline-create`, `hairline-adopt`, cùng plugin `unslop` (bật cho cả dự án trong `.claude/settings.json`, marketplace `heydamir/unslop`).

Lưu ý riêng cho repo này:

- **Hallmark** chỉ dùng cho trang hoặc site *mới* có thiết kế riêng, hoặc khi người dùng gọi tên nó. Ánh xạ vai trò màu và font của Hallmark vào token `@theme` sẵn có thay vì tạo `tokens.css` song song. Không tự chạy `scripts/install-hook.mjs` (nó ghi hook vào `.claude/settings.json`). `scripts/imagegen.mjs` gọi API bên ngoài và chỉ chạy khi có `TOGETHER_API_KEY`.
- **Hairline** tạo hình minh họa line isometric thành file HTML/SVG độc lập. Khi đưa vào app, dùng màu từ token (navy/gold/ink) thay cho màu mặc định của skill. `look.mjs` tự cài `playwright-core` vào thư mục cache để chụp ảnh.
- **unslop** dùng để sửa giao diện đang có trông "như AI làm"; giữ nguyên token màu, font và các component dùng chung đã liệt kê ở phần Kiến trúc frontend.
- Khi hướng dẫn của skill trái với file này hoặc `.claude/rules/`, làm theo file này.

Thêm, khôi phục, cập nhật skill (chạy ở gốc repo):

```bash
npx skills add <owner>/<repo> -p -a claude-code codex --copy -y   # luôn ở mức dự án, dạng bản chép
npx skills install                                                  # khôi phục theo skills-lock.json
npx skills update -p
```

- Dùng `--copy`, không dùng symlink: repo để `core.symlinks=false` trên Windows.
- Sau khi thêm hoặc sửa skill, kiểm tra hai thư mục vẫn trùng nhau: `diff -rq .agents/skills .claude/skills`.
- Commit `skills-lock.json` cùng thư mục skill.
- Danh sách skill "đang dùng" trong `.claude/rules/spec-driven-development.md` và bản sao `.agents/rules/` cũng phải cập nhật, và giữ hai file giống hệt nhau.
