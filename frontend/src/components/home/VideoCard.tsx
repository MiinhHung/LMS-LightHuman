'use client';

import React, { useState } from 'react';
import { Play } from '@phosphor-icons/react';

/**
 * Lightweight YouTube embed: shows the thumbnail and only loads the player (from the
 * privacy-enhanced youtube-nocookie domain) when the viewer presses play.
 */
export function VideoCard({
  id,
  title,
  note,
  featured = false,
}: {
  id: string;
  title: string;
  note?: string;
  featured?: boolean;
}) {
  const [playing, setPlaying] = useState(false);

  return (
    <figure className="group overflow-hidden rounded-2xl border border-line bg-white">
      <div className="relative aspect-video overflow-hidden bg-ink">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="absolute inset-0 block h-full w-full text-left"
            aria-label={`Phát video: ${title}`}
          >
            <img
              src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-navy-deep/80 via-navy-deep/10 to-transparent" />
            <span
              className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gold text-ink shadow-lg transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none ${
                featured ? 'h-16 w-16' : 'h-12 w-12'
              }`}
            >
              <Play size={featured ? 26 : 20} weight="fill" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="px-5 py-4">
        <p
          className={`font-semibold leading-snug text-ink ${featured ? 'text-[17px]' : 'text-[15px]'}`}
        >
          {title}
        </p>
        {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
      </figcaption>
    </figure>
  );
}
