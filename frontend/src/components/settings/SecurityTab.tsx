'use client';

import React, { useState } from 'react';
import { Key, ShieldCheck } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api';
import { useFeedback } from '@/lib/use-feedback';
import { firstPasswordIssue, isPasswordValid } from '@/lib/password';
import { Alert } from '@/components/ui/Alert';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordChecklist } from '@/components/ui/PasswordChecklist';

const fieldCls =
  'h-10 w-full rounded-xl border border-line bg-white px-3 text-[14px] text-ink outline-none transition-colors focus:border-navy focus:ring-2 focus:ring-navy/10';
const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink';

/**
 * Change-password form (ported from MKT-LightHuman's Settings/SecurityTab).
 * All form state lives here so typing does not re-render the whole settings page.
 * Backend: POST /auth/change-password, which also revokes every refresh token of the user.
 */
export function SecurityTab() {
  const { feedback, showSuccess, showError, showErrorFrom, clear } =
    useFeedback();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    currentPassword.length > 0 &&
    newPassword === confirmPassword &&
    isPasswordValid(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clear();
    const issue = firstPasswordIssue(newPassword);
    if (issue) return showError(issue);
    if (newPassword !== confirmPassword)
      return showError('Mật khẩu xác nhận không khớp.');
    if (newPassword === currentPassword)
      return showError('Mật khẩu mới phải khác mật khẩu hiện tại.');

    setSubmitting(true);
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      showSuccess(
        'Đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị thu hồi; lần sau bạn đăng nhập bằng mật khẩu mới.',
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showErrorFrom(
        err,
        'Không thể đổi mật khẩu. Vui lòng kiểm tra lại mật khẩu hiện tại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="border-b border-line px-5 py-3.5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <ShieldCheck size={18} weight="duotone" className="text-navy" />
          Bảo mật tài khoản
        </h2>
        <p className="mt-0.5 text-[13px] text-muted">
          Đổi mật khẩu định kỳ để bảo vệ dữ liệu đào tạo và thông tin nội bộ
        </p>
      </div>

      <div className="space-y-4 p-5">
        <Alert feedback={feedback} onDismiss={clear} />

        <form onSubmit={handleSubmit} className="max-w-lg space-y-4" noValidate>
          <div>
            <label htmlFor="current-password" className={labelCls}>
              Mật khẩu hiện tại
            </label>
            <PasswordInput
              id="current-password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={fieldCls}
              disabled={submitting}
            />
          </div>

          <div>
            <label htmlFor="new-password" className={labelCls}>
              Mật khẩu mới <span className="text-danger">*</span>
            </label>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8–12 ký tự, có số và ký tự đặc biệt"
              className={fieldCls}
              disabled={submitting}
            />
            <PasswordChecklist password={newPassword} />
          </div>

          <div>
            <label htmlFor="confirm-password" className={labelCls}>
              Xác nhận mật khẩu mới <span className="text-danger">*</span>
            </label>
            <PasswordInput
              id="confirm-password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className={fieldCls}
              disabled={submitting}
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !canSubmit}
            className="btn-primary inline-flex items-center gap-2 px-5 py-2 text-[13px]"
          >
            <Key size={15} />
            {submitting ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      </div>
    </section>
  );
}
