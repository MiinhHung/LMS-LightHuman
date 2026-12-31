import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from '@phosphor-icons/react';
import { BrandMark } from '@/components/brand/Brand';

const PROCESS_STAGES = [
  {
    title: 'Hội nhập văn hóa & quy định',
    detail:
      'Nắm rõ giá trị cốt lõi, nội quy và công cụ làm việc tại Light Human',
  },
  {
    title: 'Học bài giảng theo từng buổi',
    detail: 'Video hướng dẫn, tài liệu PDF và bài kiểm tra ngắn sau mỗi buổi',
  },
  {
    title: 'Tham gia lớp Training cùng Mentor',
    detail:
      'Đăng ký lịch học trực tiếp và nhận góp ý thực tế từ người hướng dẫn',
  },
  {
    title: 'Thực hành & đánh giá KPI',
    detail:
      'Hoàn thành bài tập thực chiến và theo dõi tiến độ lộ trình rõ ràng',
  },
];

export const authInputCls =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted focus:border-navy focus:ring-2 focus:ring-navy/10 disabled:bg-wash';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col justify-center bg-paper px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto mb-6 flex w-full max-w-[1060px] items-center justify-between">
        <Link href="/" aria-label="Về trang chủ Light Human LMS">
          <BrandMark tone="dark" size="sm" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={15} />
          Về trang chủ
        </Link>
      </div>

      <div className="mx-auto grid w-full max-w-[1060px] items-start gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-line bg-white p-6 sm:p-8 lg:col-span-6">
          <span className="inline-flex items-center rounded-full bg-gold-soft px-3 py-1 text-[12.5px] font-semibold text-ink">
            Cổng đào tạo & hội nhập nội bộ
          </span>

          <h1 className="type-display mt-4 text-[26px] text-ink sm:text-[32px]">
            Bắt đầu hành trình tại Light Human rõ ràng ngay từ ngày đầu.
          </h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-body">
            Toàn bộ thông tin hội nhập, bài giảng theo buổi, lịch lớp Training
            và bài thực hành dành cho nhân viên mới và thực tập sinh được tập
            trung tại một nơi.
          </p>

          <ol className="mt-8 space-y-5">
            {PROCESS_STAGES.map((s, i) => (
              <li key={s.title} className="flex items-start gap-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-soft text-[12.5px] font-semibold text-ink">
                  {i + 1}
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-ink">
                    {s.title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted">{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-line bg-white p-6 sm:p-8 lg:col-span-6">
          {children}
        </section>
      </div>
    </main>
  );
}
