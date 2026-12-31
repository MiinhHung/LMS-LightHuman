import React from 'react';
import { BrandEmblem } from '@/components/brand/Brand';
import { CountUp } from '@/components/ui/CountUp';
import {
  COMPANY,
  COMPANY_LINKS,
  COMPANY_STATS,
  COMPANY_VIDEOS,
  CORE_VALUES,
} from '@/lib/brand-content';
import { VideoCard } from './VideoCard';

/** "Bảng tin Light Human": company videos, mission, figures and core values. */
export function CompanyFeed() {
  return (
    <section aria-labelledby="bang-tin-title">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h2
            id="bang-tin-title"
            className="type-display text-[26px] sm:text-[32px]"
          >
            Bảng tin Light Human
          </h2>
          <p className="mt-2 text-[16px] text-muted">
            Hiểu về công ty bạn đang làm việc cùng.
          </p>
        </div>
        <nav aria-label="Kênh của Light Human">
          <ul className="flex flex-wrap gap-x-5">
            {COMPANY_LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center text-[15px] font-medium text-navy underline-offset-4 hover:underline"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {COMPANY_VIDEOS.map((v) => (
          <VideoCard key={v.id} {...v} />
        ))}
        <div className="flex flex-col justify-between gap-8 rounded-2xl bg-ink p-6 text-white md:col-span-2 lg:col-span-1">
          <div className="flex items-start gap-5">
            <p className="type-display flex-1 text-[20px] leading-[1.35]">
              {COMPANY.mission}
            </p>
            <BrandEmblem className="w-20 shrink-0" />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4 lg:grid-cols-2">
            {COMPANY_STATS.map((s) => (
              <div key={s.label} className="flex flex-col-reverse justify-end">
                <dt className="text-[14px] text-muted-on-dark">{s.label}</dt>
                <dd className="type-display text-[28px] text-gold tabular-nums">
                  <CountUp value={s.value} suffix={s.suffix} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-6 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
        {CORE_VALUES.map((v) => (
          <div key={v.title}>
            <dt className="type-display text-[20px] text-ink">{v.title}</dt>
            <dd className="mt-2 text-[15px] leading-relaxed text-muted">
              {v.body}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
