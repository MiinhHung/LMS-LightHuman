'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { EmblemFan } from './EmblemFan';

/**
 * Full-screen opening of the home page, told with the official logo: the emblem petals unfold,
 * the emblem takes its place in the logo, the name appears, and the page follows at once.
 *
 * It lives in the root layout, so it plays when `/` is loaded (first visit or F5) and not on
 * route changes. The whole timeline is CSS (`.logo-intro` in globals.css) and starts with the
 * first paint; this component only skips it on a click or key press and removes it at the end.
 * "Reduce motion" never shows it.
 */
export function LogoIntro() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<'playing' | 'skipped' | 'done'>(
    pathname === '/' ? 'playing' : 'done',
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const skip = () => setPhase('skipped');
    window.addEventListener('keydown', skip, { once: true });
    return () => window.removeEventListener('keydown', skip);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      data-skipped={phase === 'skipped' || undefined}
      className="logo-intro"
      onClick={() => setPhase('skipped')}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setPhase('done');
      }}
    >
      <div className="logo-intro__logo">
        <div className="logo-intro__emblem">
          <EmblemFan />
        </div>
        {/* The name is the logo file itself, shown one word at a time */}
        {(['light', 'human', 'tagline'] as const).map((part) => (
          <img
            key={part}
            src="/images/logo-dark.png"
            alt=""
            draggable={false}
            className={`logo-intro__word logo-intro__word--${part}`}
          />
        ))}
      </div>
    </div>
  );
}
