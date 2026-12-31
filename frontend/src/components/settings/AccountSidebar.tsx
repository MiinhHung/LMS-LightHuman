'use client';

import React, { useEffect, useState } from 'react';
import { Monitor, SignOut } from '@phosphor-icons/react';
import {
  EMPLOYMENT_LABELS,
  ROLE_LABELS,
  type EmploymentStatus,
} from '@/lib/shared';
import { apiFetch } from '@/lib/api';
import { useAuth, type UserProfileData } from '@/lib/auth-context';
import { useFeedback } from '@/lib/use-feedback';
import { Alert } from '@/components/ui/Alert';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

/** Browser + OS of the session that is open right now; nothing else is known client-side. */
function describeCurrentSession(): string {
  if (typeof navigator === 'undefined') return 'Phiên hiện tại';
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : /Firefox\//.test(ua)
            ? 'Firefox'
            : 'Trình duyệt';
  const platform = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Thiết bị khác';
  return `${browser} · ${platform}`;
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <h2 className="border-b border-line px-4 py-3 text-[14px] font-semibold text-ink">
        {title}
      </h2>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

/**
 * Right-hand column of the account settings page
 * (ported from MKT-LightHuman's Settings/AccountSidebar). Unlike MKT, the LMS backend can
 * revoke every refresh token, so "Đăng xuất mọi thiết bị" is a real action here.
 */
export function AccountSidebar({ user }: { user: UserProfileData | null }) {
  const { logout } = useAuth();
  const { confirm } = useConfirmDialog();
  const { feedback, showErrorFrom, clear } = useFeedback();
  const [busy, setBusy] = useState(false);
  // navigator exists only in the browser: read it after mount to keep hydration stable.
  const [session, setSession] = useState('Phiên hiện tại');
  useEffect(() => setSession(describeCurrentSession()), []);

  const status = user?.profile?.employmentStatus;

  const handleRevokeAll = async () => {
    clear();
    const ok = await confirm({
      title: 'Đăng xuất khỏi mọi thiết bị?',
      message:
        'Tất cả phiên đăng nhập của bạn, kể cả phiên này, sẽ bị thu hồi. Bạn cần đăng nhập lại.',
      confirmLabel: 'Đăng xuất tất cả',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await apiFetch('/auth/revoke-all-sessions', { method: 'POST' });
      logout();
    } catch (err) {
      showErrorFrom(
        err,
        'Không thể thu hồi phiên đăng nhập. Vui lòng thử lại.',
      );
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card title="Quyền hạn">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] text-muted">Vai trò</span>
          <span className="flex flex-wrap justify-end gap-1.5">
            {(user?.roles ?? []).map((r) => (
              <span
                key={r}
                className="rounded-full border border-line bg-wash px-2.5 py-0.5 text-[12px] font-medium text-ink"
              >
                {ROLE_LABELS[r] || r}
              </span>
            ))}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-muted">Tình trạng làm việc</span>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <span
              className={`h-1.5 w-1.5 rounded-full ${status === 'INACTIVE' ? 'bg-danger' : status === 'ACTIVE' ? 'bg-success' : 'bg-amber'}`}
            />
            {status
              ? EMPLOYMENT_LABELS[status as EmploymentStatus] || status
              : '—'}
          </span>
        </div>
        <p className="border-t border-line pt-3 text-[12.5px] leading-relaxed text-muted">
          Chỉ HR hoặc quản trị viên mới thay đổi được vai trò.
        </p>
      </Card>

      <Card title="Phiên đăng nhập">
        <div className="flex items-start gap-2.5">
          <Monitor size={18} className="mt-0.5 shrink-0 text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-ink">{session}</p>
            <p className="text-[12.5px] text-muted">Đang hoạt động</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Hiện tại
          </span>
        </div>

        <Alert feedback={feedback} onDismiss={clear} />

        <button
          type="button"
          onClick={handleRevokeAll}
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-danger-line bg-white px-4 py-2 text-[13px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          <SignOut size={16} />
          {busy ? 'Đang thu hồi…' : 'Đăng xuất mọi thiết bị'}
        </button>
        <p className="text-[12.5px] leading-relaxed text-muted">
          Dùng khi bạn nghi ngờ tài khoản bị lộ hoặc quên đăng xuất trên máy
          khác. Nên đổi mật khẩu ngay sau đó.
        </p>
      </Card>
    </div>
  );
}
