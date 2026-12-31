import React from 'react';
import Link from 'next/link';
import { COMPANY } from '@/lib/brand-content';

/** How a new colleague gets an account; visitors only. */
export function AccountNotice() {
  return (
    <section
      id="tai-khoan"
      aria-labelledby="tai-khoan-title"
      className="flex scroll-mt-24 flex-col items-start justify-between gap-6 rounded-2xl bg-gold-soft p-6 sm:p-8 md:flex-row md:items-center"
    >
      <div>
        <h2
          id="tai-khoan-title"
          className="type-display text-[22px] sm:text-[24px]"
        >
          Bạn là nhân viên mới hoặc thực tập sinh chưa có tài khoản?
        </h2>
        <p className="mt-2 max-w-[72ch] text-[16px] leading-relaxed text-body">
          Phòng Nhân sự (HR) cấp tài khoản qua email công ty. Nếu chưa nhận
          được, hãy báo HR hoặc gọi văn phòng theo số{' '}
          <a
            href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}
            className="font-semibold whitespace-nowrap text-ink underline underline-offset-4"
          >
            {COMPANY.phone}
          </a>
          .
        </p>
      </div>
      <Link
        href="/login"
        className="btn-primary inline-flex h-12 shrink-0 items-center px-7 text-[16px]"
      >
        Đăng nhập
      </Link>
    </section>
  );
}
