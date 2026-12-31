import React from 'react';

/**
 * Official Light Human logo files (public/images), taken from the company website:
 * logo-light.png  – "logo-on-light", for light backgrounds
 * logo-dark.png   – "logo-on-dark", white wordmark + gold emblem, for navy backgrounds
 * logo-emblem.png – the gold emblem alone, trimmed from logo-light.png
 * Do not redraw the mark; replace these files with newer official exports instead.
 */
const LOGO_RATIO = 570 / 240;

export function BrandMark({
  tone = 'light',
  size = 'md',
}: {
  /** 'light' = light-coloured logo for dark backgrounds; 'dark' = original logo for light backgrounds */
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}) {
  const height = size === 'sm' ? 40 : size === 'lg' ? 60 : 44;
  return (
    <img
      src={
        tone === 'light' ? '/images/logo-dark.png' : '/images/logo-light.png'
      }
      alt="Light Human — Personnel Love"
      width={Math.round(height * LOGO_RATIO)}
      height={height}
      // Fixed box at the image's own ratio: inside flex columns `width: auto` would stretch.
      className="block shrink-0 grow-0 self-start select-none"
      style={{
        height,
        width: Math.round(height * LOGO_RATIO),
        maxWidth: 'none',
      }}
      draggable={false}
    />
  );
}

export function BrandEmblem({ className = '' }: { className?: string }) {
  return (
    <img
      src="/images/logo-emblem.png"
      alt=""
      aria-hidden="true"
      className={`select-none ${className}`}
      draggable={false}
    />
  );
}
