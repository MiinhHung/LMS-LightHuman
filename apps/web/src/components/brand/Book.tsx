import React from 'react';

const LEAVES = [0, 1, 2, 3, 4];

/**
 * A small 3D book drawn in CSS (styles: `.book*` in globals.css).
 * The Light Human emblem is a fan of open pages, so the book is the brand's own motif.
 * - variant "intro": opens, turns its leaves, closes again (one shot, ~1.75s)
 * - variant "loop":  stays open and keeps turning leaves (for loading states)
 */
export function Book({
  variant = 'loop',
  size = 'md',
}: {
  variant?: 'intro' | 'loop';
  size?: 'sm' | 'md';
}) {
  return (
    <div
      className={`book book--${variant} ${size === 'sm' ? 'book--sm' : ''}`}
      aria-hidden="true"
    >
      <div className="book__glow" />
      <div className="book__back" />
      <div className="book__back book__back--right" />
      {LEAVES.map((i) => (
        <div
          key={i}
          className="book__leaf"
          style={
            { ['--leaf' as string]: i, zIndex: i + 1 } as React.CSSProperties
          }
        />
      ))}
      <div className="book__cover">
        <div className="book__cover-face">
          <img src="/images/logo-emblem.png" alt="" draggable={false} />
        </div>
        <div className="book__cover-inside" />
      </div>
    </div>
  );
}
