# AGENTS.md

Hướng dẫn chung cho mọi AI coding agent (Claude Code, Codex, Gemini CLI, Cursor, Copilot…) làm việc trong repo này.

## Đọc gì trước

- **`CLAUDE.md`** là tài liệu đầy đủ nhất về dự án: lệnh, kiến trúc backend/frontend, quy tắc nghiệp vụ, Git workflow. Agent nào cũng nên đọc nó trước khi sửa code, dù tên file là CLAUDE.
- **`.agents/rules/spec-driven-development.md`** (bản sao ở `.claude/rules/`): bắt buộc viết spec trước khi code tính năng, endpoint, đổi schema hay refactor lớn.
- **`frontend/AGENTS.md`**: quy tắc riêng cho frontend (Next.js 16 và Astryx). Chỉ áp dụng khi làm trong `frontend/`.

## Tóm tắt dự án

Light Human LMS: nền tảng đào tạo nội bộ. Hai dự án npm độc lập, chạy lệnh bên trong từng thư mục:

- `backend/`: NestJS 12, Prisma 6, PostgreSQL (Supabase). Cổng 4000, prefix `/api`.
- `frontend/`: Next.js 16 (App Router), React 19, Tailwind CSS v4. Cổng 3000.
- `package.json` ở gốc chỉ có script chạy cả hai cùng lúc (`npm run dev`, dùng `concurrently`). Không phải workspace: đừng cài thư viện của backend hay frontend ở gốc.

Quy ước ngôn ngữ: giao diện, thông báo lỗi API, notification và dữ liệu seed viết bằng **tiếng Việt**; comment trong code viết bằng **tiếng Anh**.

## Skill dùng chung

Skill của dự án nằm ở **`.agents/skills/`** (Codex, Gemini, Cursor… đọc ở đây) và có **bản chép giống hệt** ở **`.claude/skills/`** (Claude Code chỉ đọc ở đây). Hai thư mục phải luôn trùng nhau.

| Skill | Dùng khi | Lưu ý riêng cho repo này |
|---|---|---|
| `clean-code` | Viết hoặc sửa code bất kỳ | |
| `software-architecture` | Thiết kế module, tách lớp, đổi cấu trúc | |
| `senior-fullstack` | Tính năng chạm cả backend lẫn frontend | |
| `nextjs-best-practices` | Code Next.js | Next 16 có thay đổi phá vỡ: đối chiếu `frontend/node_modules/next/dist/docs/` |
| `frontend-design` | Dựng hoặc chỉnh giao diện | Giữ token `@theme` trong `globals.css` |
| `web-performance-optimization` | Trang chậm, bundle lớn, Core Web Vitals | |
| `systematic-debugging` | Có lỗi, test hỏng, hành vi lạ | Tìm nguyên nhân trước khi sửa |
| `code-reviewer` | Review diff, nhánh, PR | |
| `hallmark` | Dựng **trang hoặc site mới** có thiết kế riêng | Không dùng cho trang đã có, trừ khi người dùng gọi tên Hallmark. Ánh xạ vai trò màu của Hallmark vào token sẵn có (navy, gold, paper, ink…), **không** tạo `tokens.css` song song. Không tự chạy `scripts/install-hook.mjs`. |
| `hairline-create` | Vẽ hình minh họa line isometric mới (empty state, hero) | Kết quả là một file HTML độc lập |
| `hairline-adopt` | Chuyển một SVG có sẵn (icon, logo) thành hình Hairline | |

Plugin **`unslop`** (Claude Code) được bật cho cả dự án trong `.claude/settings.json`: dùng để sửa giao diện "trông như AI làm", vẫn phải giữ token màu và font của thương hiệu.

**Thứ tự ưu tiên khi xung đột:** yêu cầu của người dùng > `CLAUDE.md` và `.agents/rules/` > `frontend/AGENTS.md` > hướng dẫn trong skill. Skill thiết kế đưa ra phong cách mặc định riêng; trong repo này luôn theo hệ token và component đã có.

### Thêm hoặc cập nhật skill

Chạy ở **gốc repo**, luôn ở mức dự án (`-p`) và dạng bản chép (`--copy`), để cả hai thư mục cùng được ghi. Không dùng symlink vì repo để `core.symlinks=false` trên Windows.

```bash
npx skills add <owner>/<repo> -p -a claude-code codex --copy -y   # thêm skill
npx skills install                                                  # khôi phục theo skills-lock.json
npx skills update -p                                                # cập nhật skill của dự án
npx skills check                                                    # xem skill nào có bản mới
```

`skills-lock.json` ở gốc ghi nguồn và commit của từng skill cài từ GitHub: commit file này cùng thư mục skill. Skill viết tay (8 skill đầu bảng) không có trong lock file.
