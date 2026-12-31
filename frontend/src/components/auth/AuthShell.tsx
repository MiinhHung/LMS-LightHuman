import React from 'react';
import Link from 'next/link';
import { AuthLogo } from '@/components/brand/AuthLogo';

/** Brand panel and card proportions for each auth page. */
const PANEL = {
  login: {
    container: 'max-w-[840px]',
    grid: 'md:grid-cols-2',
    bodyPad: 'p-6 sm:p-8 md:p-9',
    // field and button height from md up
    density: 'md:[--auth-control:2.75rem]',
    wall: 'bg-art-navy',
    logoTone: 'on-dark' as const,
    logoSize: 'w-[200px] lg:w-[228px]',
    border: '',
  },
  register: {
    container: 'max-w-[960px]',
    grid: 'md:grid-cols-[minmax(0,1.45fr)_minmax(0,0.55fr)]',
    bodyPad: 'p-5 sm:p-6 md:px-8 md:py-6',
    // shorter controls keep the long form on a laptop screen
    density: 'md:[--auth-control:2.5rem]',
    wall: 'bg-art-paper',
    logoTone: 'on-light' as const,
    logoSize: 'w-[172px] lg:w-[196px]',
    border: 'md:border-l md:border-line',
  },
};

/** Centered split-card layout for sign-in and sign-up: form on the left, brand panel on the right. */
export function AuthShell({
  art,
  title,
  subtitle,
  footer,
  children,
}: {
  art: keyof typeof PANEL;
  title: string;
  subtitle?: React.ReactNode;
  /** link row under the form, e.g. "Chưa có tài khoản? Đăng ký" */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const panel = PANEL[art];
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-4 py-5 md:px-6 md:py-6">
      <div className={`w-full ${panel.container}`}>
        <section
          className={`grid overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(13,26,61,0.04),0_8px_24px_rgba(13,26,61,0.04)] ${panel.grid} ${panel.density}`}
        >
          <div className={`flex flex-col justify-center ${panel.bodyPad}`}>
            <div className="mb-4 flex justify-center md:hidden">
              <AuthLogo tone="on-light" className="w-[132px]" />
            </div>

            <div className="text-center">
              <h1 className="type-display text-[24px] font-semibold text-ink sm:text-[26px]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-balance text-[14px] leading-relaxed text-muted">
                  {subtitle}
                </p>
              )}
            </div>

            <div className="mt-5">{children}</div>

            {footer && (
              <div className="mt-4 text-center text-[13.5px] text-muted">
                {footer}
              </div>
            )}
          </div>

          <aside
            aria-hidden="true"
            className={`relative hidden items-center justify-center overflow-hidden p-8 md:flex ${panel.wall} ${panel.border}`}
          >
            <div className="auth-art flex w-full flex-col items-center justify-center">
              <AuthLogo tone={panel.logoTone} className={panel.logoSize} />
            </div>
          </aside>
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[12.5px] text-muted">
          <p>
            Cần hỗ trợ? Liên hệ HR qua{' '}
            <a href="mailto:admin@lighthuman.vn" className={authLinkCls}>
              admin@lighthuman.vn
            </a>
          </p>
          <Link href="/" className={authLinkCls}>
            Về trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}

/** Message under the field it belongs to. The field points here with aria-describedby. */
export function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-1 text-[13px] text-danger">
      {text}
    </p>
  );
}

/** Shared field surface: soft tint at rest, white while being filled. */
export const authFieldCls =
  'h-11 w-full rounded-xl border border-ink/15 bg-subtle/40 md:h-(--auth-control)';

/** Shared input style for both auth pages. The placeholder stays lighter than typed text. */
export const authInputCls = `${authFieldCls} px-3.5 text-[14.5px] text-ink outline-none transition-[background-color,border-color,box-shadow] placeholder:text-muted/85 hover:border-ink/30 read-only:bg-subtle focus:border-navy focus:bg-white focus:ring-4 focus:ring-navy/10 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15`;

export const authLabelCls = 'mb-1 block text-[13.5px] font-medium text-ink';

// Pill shape from .btn-primary, the same as every other button in the app
export const authButtonCls =
  'btn-primary inline-flex h-11 w-full items-center justify-center text-[14.5px] md:h-(--auth-control)';

export const authLinkCls =
  'font-medium text-navy underline decoration-navy/25 underline-offset-4 transition-colors hover:decoration-navy';
