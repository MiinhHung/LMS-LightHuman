'use client';

import React from 'react';

export type BadgeTone = 'neutral' | 'blue' | 'green' | 'yellow' | 'red';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-body',
  blue: 'bg-info-soft text-info',
  green: 'bg-success-soft text-success',
  yellow: 'bg-warn-soft text-warn',
  red: 'bg-danger-soft text-danger',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-muted',
  blue: 'bg-info',
  green: 'bg-success',
  yellow: 'bg-warn',
  red: 'bg-danger',
};

const STATUS_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  NOT_STARTED: { label: 'Chưa bắt đầu', tone: 'yellow' },
  IN_PROGRESS: { label: 'Đang học', tone: 'blue' },
  COMPLETED: { label: 'Hoàn thành', tone: 'green' },
  OVERDUE: { label: 'Quá hạn', tone: 'red' },
  PASSED: { label: 'Đạt', tone: 'green' },
  FAILED: { label: 'Chưa đạt', tone: 'red' },
  PENDING_REVIEW: { label: 'Chờ chấm điểm', tone: 'yellow' },
  GRADED: { label: 'Đã chấm', tone: 'green' },
  SUBMITTED: { label: 'Đã nộp', tone: 'blue' },
  NEEDS_REVISION: { label: 'Cần chỉnh sửa', tone: 'red' },
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  PUBLISHED: { label: 'Đã xuất bản', tone: 'green' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
  OPEN: { label: 'Mở đăng ký', tone: 'green' },
  FULL: { label: 'Đủ chỗ', tone: 'yellow' },
  CANCELLED: { label: 'Đã hủy', tone: 'red' },
  CONFIRMED: { label: 'Đã đăng ký', tone: 'green' },
  PENDING: { label: 'Chờ xác nhận', tone: 'yellow' },
  WAITLISTED: { label: 'Danh sách chờ', tone: 'blue' },
  REJECTED: { label: 'Từ chối', tone: 'red' },
  PRESENT: { label: 'Có mặt', tone: 'green' },
  ABSENT: { label: 'Vắng mặt', tone: 'red' },
};

export function StatusBadge({
  status,
  labelOverride,
  toneOverride,
}: {
  status: string;
  labelOverride?: string;
  toneOverride?: BadgeTone;
}) {
  const mapped = STATUS_MAP[status] || {
    label: status,
    tone: 'neutral' as BadgeTone,
  };
  const tone = toneOverride || mapped.tone;
  const label = labelOverride || mapped.label;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${TONE_CLASSES[tone]}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`}
      />
      {label}
    </span>
  );
}
