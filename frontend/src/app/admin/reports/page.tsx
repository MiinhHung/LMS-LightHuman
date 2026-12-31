'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { DownloadSimple } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader, Panel } from '@/components/ui/layout';
import { apiDownloadFile, errorMessage } from '@/lib/api';
import { btnSecondary, Notice } from '../_components/ui';
import { useNotice } from '../_components/use-notice';

const FORMATS = [
  { value: 'xlsx', label: 'Excel' },
  { value: 'csv', label: 'CSV' },
] as const;

/** `columns` lists what reports.service.ts writes into each file. */
const REPORTS = [
  {
    type: 'progress',
    title: 'Tiến độ học tập',
    rows: 'Mỗi dòng là một khóa học đã giao cho một người.',
    columns:
      'Họ tên, email, phòng ban, chương trình, khóa học, tiến độ, trạng thái, hạn và ngày hoàn thành.',
  },
  {
    type: 'onboarding',
    title: 'Hội nhập văn hóa',
    rows: 'Như báo cáo tiến độ, chỉ gồm khóa của chương trình hội nhập.',
    columns: 'Cùng các cột với báo cáo tiến độ học tập.',
  },
  {
    type: 'quiz',
    title: 'Kết quả bài kiểm tra',
    rows: 'Mỗi dòng là một lượt làm bài.',
    columns:
      'Học viên, email, khóa học, bài kiểm tra, lần thứ, điểm, kết quả, thời gian nộp.',
  },
  {
    type: 'sessions',
    title: 'Đăng ký và điểm danh lớp Training',
    rows: 'Mỗi dòng là một lượt đăng ký.',
    columns:
      'Tên lớp, ngày tổ chức, học viên, email, trạng thái đăng ký, điểm danh.',
  },
] as const;

type Report = (typeof REPORTS)[number];
type Format = (typeof FORMATS)[number]['value'];

function ReportList() {
  const { notice, notify, clearNotice } = useNotice();
  const [downloading, setDownloading] = useState<string[]>([]);

  const download = async (report: Report, format: Format) => {
    const key = `${report.type}-${format}`;
    setDownloading((keys) => [...keys, key]);
    clearNotice();
    try {
      await apiDownloadFile(
        `/reports/export?type=${report.type}&format=${format}`,
        `lms-lighthuman-${report.type}.${format}`,
      );
    } catch (e) {
      const why = errorMessage(e, 'Hãy thử lại.');
      notify(`Chưa tải được báo cáo “${report.title}”. ${why}`, 'danger');
    } finally {
      setDownloading((keys) => keys.filter((k) => k !== key));
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      {notice && (
        <Notice tone={notice.tone} onDismiss={clearNotice}>
          {notice.text}
        </Notice>
      )}
      <Panel flush>
        <ul className="divide-y divide-line">
          {REPORTS.map((report) => (
            <li
              key={report.type}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-6"
            >
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold text-ink">
                  {report.title}
                </h2>
                <p className="mt-0.5 text-[14px] text-body">{report.rows}</p>
                <p className="text-[14px] text-muted">{report.columns}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {FORMATS.map(({ value, label }) => {
                  const busy = downloading.includes(`${report.type}-${value}`);
                  return (
                    <button
                      key={value}
                      type="button"
                      disabled={busy}
                      onClick={() => download(report, value)}
                      aria-label={`Tải ${label}: ${report.title}`}
                      className={`${btnSecondary} max-sm:flex-1`}
                    >
                      <DownloadSimple size={16} />
                      {busy ? 'Đang tải' : label}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <AppShell requireAdmin>
      <PageHeader
        title="Báo cáo"
        description={
          <>
            Tải dữ liệu đào tạo về để lọc và tính tiếp. Muốn xem nhanh trên màn
            hình, vào{' '}
            <Link href="/admin" className="font-medium text-navy underline">
              Tổng quan
            </Link>
            .
          </>
        }
      />
      <ReportList />
    </AppShell>
  );
}
