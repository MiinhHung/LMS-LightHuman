'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Pause, Play } from '@phosphor-icons/react';
import { HOME_SLIDES } from '@/lib/home-content';

/**
 * The three parts of the training, one slide each. The line on the active tab is the timer: when
 * its CSS animation ends the next slide opens, so hovering, focusing or "reduce motion" (no
 * animation) also stops the rotation. The new picture pushes in from the side its tab is on.
 */
export function HomeCarousel({
  signedIn,
  pending,
}: {
  signedIn: boolean;
  /** the session is still being checked: keep the room for the buttons, show none */
  pending: boolean;
}) {
  const [{ active, previous }, setSlide] = useState({
    active: 0,
    previous: 0,
  });
  const [paused, setPaused] = useState(false);

  // 'Next' also when the last slide goes round to the first
  const forward = active === (previous + 1) % HOME_SLIDES.length;

  const show = (index: number) =>
    setSlide((s) =>
      s.active === index ? s : { active: index, previous: s.active },
    );

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Chương trình đào tạo"
      data-paused={paused}
      className="home-carousel flex flex-col overflow-hidden rounded-2xl border border-line bg-white"
    >
      <div className="flex flex-1 flex-col-reverse md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Every slide sits in the same cell, so changing slides never moves the page */}
        <div className="grid p-6 sm:p-8 lg:p-10">
          {HOME_SLIDES.map((s, i) => (
            <div
              key={s.id}
              aria-hidden={i !== active}
              className={`col-start-1 row-start-1 flex flex-col justify-center transition-opacity duration-300 motion-reduce:transition-none ${
                i === active ? 'opacity-100' : 'invisible opacity-0'
              }`}
            >
              <h2 className="type-display text-[28px] text-balance sm:text-[34px]">
                {s.title}
              </h2>
              <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-pretty text-muted">
                {s.body}
              </p>
              <div
                className={`mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 ${pending ? 'invisible' : ''}`}
              >
                <Link
                  href={signedIn ? s.href : '/login'}
                  className="btn-primary inline-flex h-12 items-center px-7 text-[16px]"
                >
                  {signedIn ? s.action : 'Đăng nhập'}
                </Link>
                {!signedIn && (
                  <a
                    href="#tai-khoan"
                    className="inline-flex h-12 items-center text-[15px] font-medium text-ink underline decoration-line-strong underline-offset-[6px] transition-colors hover:decoration-ink"
                  >
                    Cách nhận tài khoản
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="relative isolate aspect-[16/10] overflow-hidden bg-subtle md:aspect-auto">
          {HOME_SLIDES.map((s, i) => (
            <div
              key={s.id}
              data-move={
                active === previous
                  ? undefined
                  : i === active
                    ? 'in'
                    : i === previous
                      ? 'out'
                      : undefined
              }
              style={{ '--dir': forward ? 1 : -1 } as React.CSSProperties}
              className={`slide-photo absolute inset-0 ${
                i === active ? 'z-[2]' : i === previous ? 'z-[1]' : 'invisible'
              }`}
            >
              <Image
                src={s.image}
                alt={i === active ? s.imageAlt : ''}
                fill
                preload={i === 0}
                // Wider than the slot: a 4:3 picture fills its height and is cropped at the sides
                sizes="(min-width: 768px) 700px, 100vw"
                className="object-cover"
                style={{ objectPosition: s.focus }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-stretch border-t border-line">
        {HOME_SLIDES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-current={i === active || undefined}
            onClick={() => show(i)}
            className={`relative min-h-14 flex-1 px-2 text-[14px] transition-colors sm:px-6 sm:text-left sm:text-[15px] ${
              i === active
                ? 'font-semibold text-ink'
                : 'font-medium text-muted hover:bg-wash hover:text-ink'
            }`}
          >
            {s.tab}
            {i === active && (
              <span
                key={active}
                aria-hidden="true"
                onAnimationEnd={() => show((active + 1) % HOME_SLIDES.length)}
                className="home-carousel__timer absolute inset-x-0 top-[-1px] h-[3px] bg-gold"
              />
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? 'Chạy tiếp trình chiếu' : 'Dừng trình chiếu'}
          className="flex w-14 shrink-0 items-center justify-center border-l border-line text-muted transition-colors hover:bg-wash hover:text-ink motion-reduce:hidden"
        >
          {paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
      </div>
    </section>
  );
}
