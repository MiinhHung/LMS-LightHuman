'use client';

import React, { useEffect, useState } from 'react';
import { Book } from './Book';

/** Total length of the one-shot book animation in globals.css (cover-open-close). */
const INTRO_MS = 1750;
const FADE_MS = 420;

/**
 * Full-screen intro shown once per page load (first visit or F5): the Light Human
 * book opens, its leaves turn, it closes, and the overlay fades into the app.
 * Client-side route changes do not replay it because the root layout stays mounted.
 * Click/tap skips it; with "reduce motion" it is not shown at all.
 */
export function BookIntro() {
  const [phase, setPhase] = useState<'playing' | 'leaving' | 'done'>('playing');

  useEffect(() => {
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduce) {
      setPhase('done');
      return;
    }
    const leave = window.setTimeout(() => setPhase('leaving'), INTRO_MS);
    const done = window.setTimeout(() => setPhase('done'), INTRO_MS + FADE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const t = window.setTimeout(() => setPhase('done'), FADE_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      className={`intro-overlay ${phase === 'leaving' ? 'is-leaving' : ''}`}
      onClick={() => setPhase('leaving')}
      role="presentation"
    >
      <div className="flex flex-col items-center gap-8">
        <Book variant="intro" />
        <p className="font-mono text-[12px] text-muted-on-dark">
          Light Human Academy
        </p>
      </div>
    </div>
  );
}
