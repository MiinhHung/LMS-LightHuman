'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { FileCsv, FileXls, Info } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader, Panel } from '@/components/ui/layout';
import { apiDownloadFile } from '@/lib/api';
import { btnPrimarySm, btnSecondarySm } from '../_components/ui';

const REPORT_TYPES = [
  {
    type: 'progress' as const,
    title: 'Báo cáo Tiến độ học tập tổng hợp',
    description:
      'Bao gồm thông tin nhân viên, phòng ban, khóa học được giao, phần trăm tiến độ, trạng thái và hạn hoàn thành.',
  },
  {
    type: 'onboarding' as const,
    title: 'Báo cáo Hội nhập văn hóa (Onboarding)',
    description:
      'Theo dõi tỷ lệ hoàn thành chương trình Onboarding của nhân sự mới theo phòng ban và thời hạn.',
  },
  {
    type: 'quiz' as const,
    title: 'Báo cáo Kết quả Bài kiểm tra (Quiz)',
    description:
      'Chi tiết các lần làm bài kiểm tra của học viên: điểm số, trạng thái đạt/chưa đạt và thời gian nộp.',
  },
  {
    type: 'sessions' as const,
    title: 'Báo cáo Đăng ký & Điểm danh Lớp Training',
    description:
      'Danh sách đăng ký, trạng thái xác nhận và kết quả điểm danh từng buổi đào tạo trực tiếp.',
  },
];

export default function AdminReportsPage() {
  const [downloading, setDownloading] = useState<string | null>(null);

  async function handleExport(
    type: 'progress' | 'quiz' | 'sessions' | 'onboarding',
    format: 'xlsx' | 'csv',
  ) {
    const key = `${type}-${format}`;
    setDownloading(key);
    try {
      await apiDownloadFile(
        `/reports/export?type=${type}&format=${format}`,
        `lms-lighthuman-${type}.${format}`,
      );
    } finally {
      setDownloading(null);
    }
  }

  return (
    <AppShell requireAdmin>
      <PageHeader
        title="Báo cáo"
        description="Xuất dữ liệu đào tạo ra Excel (.xlsx) hoặc CSV phục vụ báo cáo HR và Ban Giám đốc."
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel title="Mẫu báo cáo" className="lg:col-span-8" flush>
          <ul className="divide-y divide-line">
            {REPORT_TYPES.map((rep) => {
              const busyXlsx = downloading === `${rep.type}-xlsx`;
              const busyCsv = downloading === `${rep.type}-csv`;
              return (
                <li
                  key={rep.type}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-wash sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-gold-deep">
                      {rep.type}
                    </p>
                    <h2 className="mt-0.5 text-[14px] font-semibold text-ink">
                      {rep.title}
                    </h2>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                      {rep.description}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busyXlsx}
                      onClick={() => handleExport(rep.type, 'xlsx')}
                      className={btnPrimarySm}
                    >
                      <FileXls size={14} />
                      {busyXlsx ? 'Đang xuất…' : 'Excel'}
                    </button>
                    <button
                      type="button"
                      disabled={busyCsv}
                      onClick={() => handleExport(rep.type, 'csv')}
                      className={btnSecondarySm}
                    >
                      <FileCsv size={14} />
                      {busyCsv ? 'Đang xuất…' : 'CSV'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Lưu ý" className="lg:col-span-4 lg:self-start">
          <ul className="space-y-3 text-[13px] text-body">
            <li className="flex gap-2">
              <Info
                size={15}
                className="mt-0.5 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
              <span>
                File CSV được mã hóa UTF-8 kèm BOM để mở trực tiếp trên
                Microsoft Excel tiếng Việt không bị lỗi font chữ.
              </span>
            </li>
            <li className="flex gap-2">
              <Info
                size={15}
                className="mt-0.5 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
              <span>
                Cần số liệu nhanh theo phòng ban hoặc khóa học? Xem{' '}
                <Link href="/admin" className="font-medium text-navy underline">
                  Dashboard đào tạo
                </Link>
                .
              </span>
            </li>
          </ul>
        </Panel>
      </div>
    </AppShell>
  );
}
