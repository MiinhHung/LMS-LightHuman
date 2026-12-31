'use client';

import React, { useState } from 'react';
import { btnSecondary, Notice } from '@/app/admin/_components/ui';
import { useNotice } from '@/app/admin/_components/use-notice';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Panel } from '@/components/ui/layout';
import { apiFetch, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/dates';
import { firstPasswordIssue } from '@/lib/password';
import type { StaffMember } from './staff';

function Row({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-[15px] font-medium text-ink">{title}</p>
        <p className="text-[14px] text-muted">{description}</p>
      </div>
      {action}
    </li>
  );
}

/** Password and lock of one account. These act at once, apart from the form above. */
export function AccountPanel({
  user,
  isSelf,
  onChanged,
}: {
  user: StaffMember;
  isSelf: boolean;
  onChanged: () => Promise<void>;
}) {
  const { confirm, prompt } = useConfirmDialog();
  const { notice, notify, clearNotice } = useNotice();
  const [busy, setBusy] = useState(false);

  const run = async (request: () => Promise<unknown>, done: string) => {
    setBusy(true);
    clearNotice();
    try {
      await request();
      await onChanged();
      notify(done);
    } catch (e) {
      notify(errorMessage(e, 'Chưa thực hiện được. Hãy thử lại.'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    const newPassword = await prompt({
      title: 'Đặt lại mật khẩu',
      message: `Mật khẩu tạm mới cho ${user.fullName}. Gửi cho họ qua kênh nội bộ và nhắc đổi sau khi đăng nhập.`,
      confirmLabel: 'Đặt lại mật khẩu',
      input: {
        label: 'Mật khẩu tạm',
        defaultValue: '',

        validate: firstPasswordIssue,
      },
    });
    if (!newPassword) return;
    await run(
      () =>
        apiFetch(`/users/${user.id}/reset-password`, {
          method: 'POST',
          body: JSON.stringify({ newPassword }),
        }),
      'Đã đặt lại mật khẩu.',
    );
  };

  const toggleLock = async () => {
    const locking = user.isActive;
    const ok = await confirm({
      title: locking
        ? `Khóa tài khoản ${user.fullName}?`
        : `Mở khóa tài khoản ${user.fullName}?`,
      message: locking
        ? 'Người này không đăng nhập được nữa. Lịch sử học tập vẫn được giữ.'
        : 'Người này đăng nhập lại được bằng mật khẩu hiện có.',
      confirmLabel: locking ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
      tone: locking ? 'danger' : 'default',
    });
    if (!ok) return;
    await run(
      () =>
        apiFetch(`/users/${user.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: !locking }),
        }),
      locking ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.',
    );
  };

  return (
    <Panel
      title="Đăng nhập"
      description={
        user.lastLoginAt
          ? `Đăng nhập lần cuối ngày ${formatDate(user.lastLoginAt)}.`
          : 'Chưa đăng nhập lần nào.'
      }
      flush
    >
      {notice && (
        <div className="px-5 pt-4">
          <Notice tone={notice.tone} onDismiss={clearNotice}>
            {notice.text}
          </Notice>
        </div>
      )}
      <ul className="divide-y divide-line">
        <Row
          title="Mật khẩu"
          description="Cấp mật khẩu tạm mới khi nhân viên quên mật khẩu."
          action={
            <button
              type="button"
              disabled={busy}
              onClick={resetPassword}
              className={btnSecondary}
            >
              Đặt lại mật khẩu
            </button>
          }
        />
        <Row
          title={user.isActive ? 'Khóa tài khoản' : 'Tài khoản đang bị khóa'}
          description={
            isSelf
              ? 'Bạn không thể tự khóa tài khoản của mình.'
              : user.isActive
                ? 'Chặn đăng nhập, vẫn giữ lịch sử học tập.'
                : 'Mở khóa để người này đăng nhập lại.'
          }
          action={
            !isSelf && (
              <button
                type="button"
                disabled={busy}
                onClick={toggleLock}
                className={`${btnSecondary} ${user.isActive ? 'text-danger' : ''}`}
              >
                {user.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
              </button>
            )
          }
        />
      </ul>
    </Panel>
  );
}
