import React from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import { CountUp } from '@/components/ui/CountUp';
import { Reveal } from '@/components/ui/Reveal';
import {
  COMPANY,
  COMPANY_LINKS,
  COMPANY_STATS,
  COMPANY_VIDEOS,
  CORE_VALUES,
} from '@/lib/brand-content';
import { VideoCard } from './VideoCard';

/** "Bảng tin Light Human": company videos, mission, figures and core values on the home page. */
export function CompanyFeed() {
  return (
    <section aria-labelledby="company-feed-title" className="space-y-5">
      <Reveal className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="company-feed-title" className="type-display text-[22px]">
            Bảng tin Light Human
          </h2>
          <p className="mt-1 text-[14px] text-muted">
            Hiểu về công ty bạn đang làm việc cùng.
          </p>
        </div>
        <nav aria-label="Kênh của Light Human" className="flex flex-wrap gap-1.5">
          {COMPANY_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-[12px] font-medium text-ink transition-colors hover:border-navy"
            >
              {l.label}
              <ArrowUpRight size={12} />
            </a>
          ))}
        </nav>
      </Reveal>

      <Reveal className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {COMPANY_VIDEOS.map((v, i) => (
          <VideoCard key={v.id} {...v} featured={i === 0} />
        ))}

        <div className="relative overflow-hidden rounded-2xl bg-ink p-6 text-white md:col-span-2 lg:col-span-1">
          <img
            src="/images/logo-emblem.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-8 w-56 opacity-[0.08]"
          />
          <p className="font-mono text-[11px] text-gold">Sứ mệnh</p>
          <blockquote className="type-display relative mt-2 text-[19px] leading-[1.25] text-white">
            {COMPANY.mission}
          </blockquote>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/10 pt-5">
            {COMPANY_STATS.map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="text-[12px] text-muted-on-dark">{s.label}</dt>
                <dd className="type-figure text-[22px] font-semibold text-gold">
                  <CountUp value={s.value} suffix={s.suffix} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>

      <Reveal>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CORE_VALUES.map((v) => (
            <li
              key={v.title}
              className="rounded-2xl border border-line bg-white px-5 py-4"
            >
              <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-gradient-to-br from-amber to-gold"
                />
                {v.title}
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                {v.body}
              </p>
            </li>
          ))}
        </ul>
      </Reveal>

      <p className="text-[12px] text-muted">
        {COMPANY.legalName}. {COMPANY.address}. {COMPANY.phone},{' '}
        {COMPANY.email}
      </p>
    </section>
  );
}
