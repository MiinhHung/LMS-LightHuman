'use client';

import React, { useState } from 'react';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { ROLE_LABELS } from '@lms/shared';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader, Panel } from '@/components/ui/layout';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const inputClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-ink';

export default function ProfilePage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setMsg('Đổi mật khẩu thành công.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (e: any) {
      setErr(e.message || 'Đổi mật khẩu thất bại');
    }
  };

  const initials =
    user?.fullName
      ?.trim()
      .split(/\s+/)
      .slice(-2)
      .map((p) => p[0])
      .join('')
      .toUpperCase() ?? '';

  const rows: { label: string; value: React.ReactNode; mono?: boolean }[] = [
    { label: 'Email', value: user?.email },
    {
      label: 'Mã nhân viên',
      value: user?.profile?.employeeCode || '—',
      mono: true,
    },
    { label: 'Phòng ban', value: user?.profile?.department?.name || '—' },
    { label: 'Chức danh', value: user?.profile?.jobTitle || '—' },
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
    <AppShell>
      <PageHeader
        title="Hồ sơ cá nhân"
        description="Thông tin nhân sự của bạn và cài đặt bảo mật tài khoản."
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel title="Thông tin nhân sự" className="lg:col-span-7" flush>
          <div className="flex items-center gap-4 border-b border-line px-5 py-4">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[15px] font-semibold text-gold"
            >
              {initials}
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
                className="grid grid-cols-[140px_1fr] gap-3 px-5 py-3 text-[13px] sm:grid-cols-[180px_1fr]"
              >
                <dt className="text-muted">{r.label}</dt>
                <dd
                  className={`min-w-0 break-words text-ink ${r.mono ? 'font-mono' : ''}`}
                >
                  {r.value}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel
          title="Đổi mật khẩu"
          description="Mật khẩu mới có tối thiểu 6 ký tự."
          className="self-start lg:col-span-5"
        >
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label
                htmlFor="current-password"
                className="mb-1.5 block text-[13px] font-medium text-ink"
              >
                Mật khẩu hiện tại
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-[13px] font-medium text-ink"
              >
                Mật khẩu mới
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            {msg && (
              <p
                role="status"
                className="flex items-center gap-1.5 rounded-xl bg-success-soft px-3 py-2 text-[13px] text-success"
              >
                <CheckCircle size={15} weight="fill" />
                {msg}
              </p>
            )}
            {err && (
              <p
                role="alert"
                className="flex items-center gap-1.5 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger"
              >
                <WarningCircle size={15} weight="fill" />
                {err}
              </p>
            )}
            <button type="submit" className="btn-primary px-5 py-2 text-[13px]">
              Cập nhật mật khẩu
            </button>
          </form>
        </Panel>
      </div>
    </AppShell>
  );
}
