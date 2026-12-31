import React from 'react';
import Link from 'next/link';
import { Reveal } from '@/components/ui/Reveal';
import { ONBOARDING_STEPS } from '@/lib/home-content';

/** The first weeks in three steps, joined by a line that draws itself when it scrolls into view. */
export function OnboardingSteps({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="hoi-nhap-title">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h2
            id="hoi-nhap-title"
            className="type-display text-[26px] text-balance sm:text-[32px]"
          >
            Quy trình hội nhập cho nhân viên mới và thực tập sinh
          </h2>
          <p className="mt-2 text-[16px] text-muted">
            Ba bước giúp bạn nắm vững thông tin công ty và sẵn sàng bắt nhịp
            công việc.
          </p>
        </div>
        {signedIn && (
          <Link
            href="/onboarding"
            className="btn-secondary inline-flex h-11 items-center px-5 text-[15px]"
          >
            Vào trang Hội nhập
          </Link>
        )}
      </div>

      <Reveal className="journey mt-6 rounded-2xl border border-line bg-white p-6 sm:p-8 lg:p-10">
        <ol className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-0">
          {ONBOARDING_STEPS.map((step, i) => (
            <li
              key={step.title}
              className="relative flex gap-5 md:block md:pr-10"
              style={{ '--i': i } as React.CSSProperties}
            >
              {i < ONBOARDING_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="journey__line absolute top-12 bottom-[-32px] left-[23px] w-[3px] bg-gold md:top-[23px] md:right-0 md:bottom-auto md:left-12 md:h-[3px] md:w-auto"
                />
              )}
              <span className="type-display relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-[20px] text-gold">
                {i + 1}
              </span>
              <div className="md:mt-5">
                <h3 className="text-[18px] leading-snug font-semibold text-ink">
                  {step.title}
                </h3>
                <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-muted">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
}
