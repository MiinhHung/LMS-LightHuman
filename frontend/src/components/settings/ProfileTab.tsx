'use client';

import React from 'react';
import { ROLE_LABELS } from '@/lib/shared';
import type { UserProfileData } from '@/lib/auth-context';

const initialsOf = (name?: string) =>
  name
    ?.trim()
    .split(/\s+/)
    .slice(-2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || '?';

/**
 * Read-only personal information (layout ported from MKT-LightHuman's Settings/ProfileTab).
 * The LMS has no self-service profile API: HR edits these fields in Quản trị → Người dùng.
 */
export function ProfileTab({ user }: { user: UserProfileData | null }) {
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: 'Email đăng nhập', value: user?.email },
    { label: 'Mã nhân viên', value: user?.profile?.employeeCode || '—' },
    { label: 'Phòng ban', value: user?.profile?.department?.name || '—' },
    { label: 'Chức danh', value: user?.profile?.jobTitle || '—' },
    { label: 'Số điện thoại', value: user?.profile?.phone || '—' },
    {
      label: 'Mentor / Quản lý',
      value: user?.profile?.manager?.fullName || '—',
    },
    {
      label: 'Vai trò',
      value: user?.roles.map((r) => ROLE_LABELS[r] || r).join(', '),
    },
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="border-b border-line px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-ink">Hồ sơ cá nhân</h2>
        <p className="mt-0.5 text-[13px] text-muted">
          Thông tin nhân sự dùng trong lộ trình học, báo cáo và thông báo
        </p>
      </div>

      <div className="flex items-center gap-4 border-b border-line px-5 py-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink text-[15px] font-semibold text-gold">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt="Ảnh đại diện"
              className="h-full w-full object-cover"
            />
          ) : (
            initialsOf(user?.fullName)
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[16px] font-semibold text-ink">
            {user?.fullName}
          </p>
          <p className="truncate text-[13px] text-muted">
            {user?.profile?.jobTitle || 'Nhân viên Light Human'}
          </p>
        </div>
      </div>

      <dl className="divide-y divide-line">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[130px_1fr] gap-3 px-5 py-3 text-[13px] sm:grid-cols-[180px_1fr]"
          >
            <dt className="text-muted">{r.label}</dt>
            <dd className="min-w-0 break-words text-ink">{r.value}</dd>
          </div>
        ))}
      </dl>

      <p className="border-t border-line bg-wash px-5 py-3 text-[12.5px] text-muted">
        Cần sửa thông tin? Liên hệ bộ phận HR để cập nhật hồ sơ của bạn.
      </p>
    </section>
  );
}
