'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeSlash, WarningCircle } from '@phosphor-icons/react';
import { useAuth } from '@/lib/auth-context';
import { BrandMark } from '@/components/brand/Brand';

const DEMO_ACCOUNTS = [
  {
    label: 'Quản trị (Admin, HR, Mentor)',
    email: 'admin@lighthuman.vn',
    password: 'Password@123',
  },
  {
    label: 'Học viên 1',
    email: 'hocvien1@lighthuman.vn',
    password: 'Password@123',
  },
  {
    label: 'Học viên 2',
    email: 'hocvien2@lighthuman.vn',
    password: 'Password@123',
  },
];

// The four stages of the Light Human recruitment process (Quy trình đào tạo tuyển dụng, v2026.06.08)
const PROCESS_STAGES = [
  {
    title: 'Nhận dự án',
    detail: 'Đọc JD, tìm hiểu doanh nghiệp, kick-off với Lead',
  },
  {
    title: 'Lập kế hoạch & tạo nguồn',
    detail: 'Content, poster, sourcing LinkedIn & social',
  },
  {
    title: 'Call screen & đánh giá',
    detail: 'Screen CV 2–3 phút, gọi sơ vấn, hẹn phỏng vấn',
  },
  {
    title: 'Follow & onboard',
    detail: 'Theo sát ứng viên đến khi qua thử việc',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.roles.includes('ADMIN') || user.roles.includes('HR_ADMIN')) {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError(
        err.message ||
          'Đăng nhập không thành công. Kiểm tra lại email và mật khẩu.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-navy-deep bg-[radial-gradient(ellipse_at_80%_10%,rgba(31,53,118,0.85),transparent_55%)] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <img
          src="/images/logo-emblem.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-28 w-[560px] opacity-[0.07]"
        />
        <div className="relative z-10">
          <BrandMark tone="light" size="lg" />
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="type-display text-[42px] text-white">
            Mỗi Headhunter giỏi bắt đầu từ một quy trình rõ ràng.
          </h1>
          <p className="mt-4 text-[15px] text-white/65">
            Lộ trình hội nhập, đào tạo chuyên môn và lịch lớp Training của Light
            Human — ở cùng một nơi.
          </p>

          <ol className="stagger mt-10 space-y-0">
            {PROCESS_STAGES.map((s, i) => (
              <li
                key={s.title}
                className="relative flex gap-4 pb-6 last:pb-0"
                style={{ ['--i' as string]: i + 2 } as React.CSSProperties}
              >
                {i < PROCESS_STAGES.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[13px] top-8 bottom-1 w-px bg-white/15"
                  />
                )}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold/60 font-mono text-[12px] font-semibold text-gold">
                  {i + 1}
                </span>
                <span className="pt-0.5">
                  <span className="block text-[15px] font-medium text-white">
                    {s.title}
                  </span>
                  <span className="block text-[13px] text-white/55">
                    {s.detail}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <p className="relative z-10 font-mono text-[12px] text-muted-on-dark">
          Light Human Academy · Personnel Love
        </p>
      </section>

      {/* Form panel */}
      <section className="flex flex-col justify-center px-5 py-12 sm:px-10">
        <div className="animate-editorial-enter mx-auto w-full max-w-[400px]">
          <div className="mb-10 lg:hidden">
            <BrandMark tone="dark" />
          </div>

          <h2 className="font-serif-editorial text-[32px]">Đăng nhập</h2>
          <p className="mt-2 text-[15px] text-muted">
            Dùng email công ty Light Human của bạn.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-5"
            noValidate={false}
          >
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten.nhanvien@lighthuman.vn"
                className="w-full border border-line bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted/60"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-line bg-white py-2.5 pl-3.5 pr-11 text-[15px] text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-danger-line bg-danger-soft px-3 py-2.5 text-sm text-danger"
              >
                <WarningCircle size={18} className="mt-px shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-[15px]"
            >
              {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>

          <div className="mt-10 border-t border-line pt-6">
            <p className="text-sm font-medium text-ink">Tài khoản dùng thử</p>
            <p className="mt-0.5 text-[13px] text-muted">
              Chọn một vai trò để điền sẵn thông tin đăng nhập.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                    }}
                    aria-pressed={selected}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-navy bg-white ring-1 ring-navy'
                        : 'border-line bg-white hover:border-line-strong'
                    }`}
                  >
                    <span className="block text-sm font-medium text-ink">
                      {acc.label}
                    </span>
                    <span className="block truncate text-[12px] text-muted">
                      {acc.email}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
