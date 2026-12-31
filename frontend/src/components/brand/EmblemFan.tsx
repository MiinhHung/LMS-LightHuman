import React from 'react';

/**
 * The Light Human emblem opening once, petal by petal. Every petal is a slice of the official
 * logo-emblem.png (nothing is redrawn): the clip edges run through the gaps between petals, so
 * the slices add up to the exact logo. `fold` is the turn that brings a petal back to the middle.
 */
const PETALS: { fold: number; clip: string }[] = [
  // Back row first, front petals last, as in the logo.
  { fold: -124, clip: '360 86,140 55,0 40,0 0,470 0' },
  { fold: 130, clip: '470 0,600 0,600 56,532 82' },
  { fold: -97, clip: '212 153,0 190,0 40,140 55,360 86' },
  { fold: 100, clip: '532 82,600 56,600 0,1088 0,1088 80,750 99' },
  { fold: 85, clip: '750 99,1088 80,1088 214,955 192' },
  { fold: -70, clip: '174 284,257 452,250 668,0 668,0 190,212 153' },
  {
    fold: 57,
    clip: '955 192,1088 214,1088 668,870 668,870 600,722 478,806 307',
  },
  { fold: -30, clip: '375 311,418 506,440 668,250 668,257 452,174 284' },
  {
    fold: 28,
    clip: '806 307,722 478,870 600,870 668,500 668,484 445',
  },
  { fold: -5, clip: '484 445,500 668,440 668,418 506,375 311' },
];

/** All coordinates above are in a 1088 x 668 box; every petal starts at the hub. */
const WIDTH = 1088;
const HEIGHT = 668;
const HUB = '480 103';

const toPercent = (point: string) => {
  const [x, y] = point.split(' ').map(Number);
  return `${((x / WIDTH) * 100).toFixed(2)}% ${((y / HEIGHT) * 100).toFixed(2)}%`;
};

export function EmblemFan({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`emblem-fan relative aspect-[1088/668] ${className}`}
    >
      {PETALS.map((petal) => (
        <img
          key={petal.clip}
          src="/images/logo-emblem.png"
          alt=""
          draggable={false}
          className="emblem-fan__petal absolute inset-0 h-full w-full select-none"
          style={
            {
              clipPath: `polygon(${[HUB, ...petal.clip.split(',')].map(toPercent).join(', ')})`,
              '--fold': `${petal.fold}deg`,
              // Middle petals open first, the outer ones follow
              '--i': Math.round(Math.abs(petal.fold) / 13),
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
