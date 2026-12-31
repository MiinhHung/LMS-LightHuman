'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Info } from '@phosphor-icons/react';
import { useAuth } from '@/lib/auth-context';
import { useFeedback } from '@/lib/use-feedback';
import { Alert } from '@/components/ui/Alert';
import { PasswordInput } from '@/components/ui/PasswordInput';
import {
  AuthShell,
  FieldError,
  authButtonCls,
  authInputCls,
  authLabelCls,
  authLinkCls,
} from '@/components/auth/AuthShell';

type Field = 'email' | 'password';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [invalid, setInvalid] = useState<{ field: Field; text: string }>();
  const [showHelp, setShowHelp] = useState(false);
  const { feedback, showErrorFrom, clear } = useFeedback();

  const focusField = (field: Field) =>
    document.getElementById(`login-${field}`)?.focus();

  const reject = (field: Field, text: string) => {
    setInvalid({ field, text });
    focusField(field);
  };

  const errorProps = (field: Field) =>
    invalid?.field === field
      ? {
          'aria-invalid': true,
          'aria-describedby': `login-${field}-error`,
        }
      : {};

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clear();
    setInvalid(undefined);
    if (!email.trim()) return reject('email', 'Vui lòng nhập email.');
    if (!password) return reject('password', 'Vui lòng nhập mật khẩu.');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      if (user.roles.includes('ADMIN') || user.roles.includes('HR_ADMIN')) {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      showErrorFrom(
        err,
        'Đăng nhập không thành công. Kiểm tra lại email và mật khẩu.',
      );
      // Only on failure: after success the button stays busy until the next page shows
      setSubmitting(false);
      focusField('password');
    }
  };

  return (
    <AuthShell
      art="login"
      title="Chào mừng trở lại"
      subtitle="Đăng nhập vào tài khoản Light Human của bạn."
      footer={
        <p>
          Chưa có tài khoản?{' '}
          <Link href="/register" className={authLinkCls}>
            Đăng ký
          </Link>
        </p>
      }
    >
      <Alert feedback={feedback} onDismiss={clear} className="mb-4" />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div>
          <label htmlFor="login-email" className={authLabelCls}>
            Email công ty
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setInvalid(undefined);
            }}
            placeholder="ten.nhanvien@lighthuman.vn"
            className={authInputCls}
            readOnly={submitting}
            {...errorProps('email')}
          />
          <FieldError
            id="login-email-error"
            text={invalid?.field === 'email' ? invalid.text : undefined}
          />
        </div>

        <div className="relative">
          <label htmlFor="login-password" className={authLabelCls}>
            Mật khẩu
          </label>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setInvalid(undefined);
            }}
            placeholder="Nhập mật khẩu"
            className={authInputCls}
            readOnly={submitting}
            {...errorProps('password')}
          />
          {/* After the field in the DOM so Tab goes from email straight to the password */}
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="absolute right-0 top-0 -my-2 py-2 text-[13px] font-medium text-navy underline-offset-4 hover:underline"
          >
            Quên mật khẩu?
          </button>
          <FieldError
            id="login-password-error"
            text={invalid?.field === 'password' ? invalid.text : undefined}
          />
          <div role="status">
            {showHelp && (
              <p className="mt-4 flex gap-2.5 rounded-xl bg-info-soft px-3.5 py-3 text-[14px] leading-relaxed text-ink">
                <Info size={18} className="mt-0.5 shrink-0 text-navy" />
                <span>
                  Tài khoản LMS do bộ phận HR cấp. Vui lòng liên hệ HR
                  (admin@lighthuman.vn) để được đặt lại mật khẩu.
                </span>
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={`${authButtonCls} mt-2`}
        >
          {submitting ? 'Đang xác thực…' : 'Đăng nhập'}
        </button>
      </form>
    </AuthShell>
  );
}
