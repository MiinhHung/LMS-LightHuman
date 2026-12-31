import React from 'react';
import { EmblemFan } from './EmblemFan';

/**
 * The official logo on the sign-in and sign-up pages, with its emblem opening once. The name is
 * the logo file itself with the emblem clipped away (`.logo-open` in globals.css), and the
 * petals are the same slices the home page intro uses, so nothing is redrawn.
 */
export function AuthLogo({
  tone = 'on-light',
  className = '',
}: {
  tone?: 'on-light' | 'on-dark';
  className?: string;
}) {
  const wordmarkSrc =
    tone === 'on-dark' ? '/images/logo-dark.png' : '/images/logo-light.png';

  return (
    <div
      role="img"
      aria-label="Light Human, Personnel Love"
      className={`logo-open relative aspect-[570/240] shrink-0 select-none ${className}`}
    >
      <img
        src={wordmarkSrc}
        alt=""
        draggable={false}
        className="logo-open__name absolute inset-0 h-full w-full"
      />
      <div className="absolute left-[52.46%] top-0 w-[47.72%]">
        <EmblemFan />
      </div>
    </div>
  );
}
