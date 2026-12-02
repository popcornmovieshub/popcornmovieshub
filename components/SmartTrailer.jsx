'use client';

import { useState } from 'react';
import { getTmdbImage } from '../lib/supabase';

export default function SmartTrailer({ title, releaseYear, trailerKey, isEmbeddable, backdropPath }) {
  const [playing, setPlaying] = useState(false);

  const backdropUrl =
    getTmdbImage(backdropPath, 'w780') ||
    (trailerKey ? `https://i.ytimg.com/vi/${trailerKey}/hqdefault.jpg` : null);

  const youtubeWatchUrl = trailerKey
    ? `https://www.youtube.com/watch?v=${trailerKey}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${title} ${releaseYear || ''} official trailer`
      )}`;

  if (trailerKey && isEmbeddable) {
    return (
      <div className="space-y-3">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-xl">
          {playing ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
              title={`${title} Official Trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              className="group relative flex h-full w-full items-center justify-center text-left"
            >
              {backdropUrl && (
                <img
                  src={backdropUrl}
                  alt={`${title} Trailer Preview`}
                  className="h-full w-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-300"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="relative z-10 flex flex-col items-center gap-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500 text-black shadow-lg group-hover:scale-110 transition-transform">
                  <svg className="h-7 w-7 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
                <span className="rounded-full bg-black/75 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-sm">
                  Play Official Trailer
                </span>
              </div>
            </button>
          )}
        </div>
        <div className="flex justify-end">
          <a
            href={youtubeWatchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-zinc-400 hover:text-amber-400 transition-colors"
          >
            Open trailer directly on YouTube ↗
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 sm:p-8">
      {backdropUrl && (
        <img
          src={backdropUrl}
          alt={`${title} Backdrop`}
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
      )}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-white">{title} – Official Trailer</h3>
          <p className="mt-1 text-sm text-zinc-300">
            {trailerKey
              ? 'Studio restrictions require watching this official trailer directly on YouTube.'
              : 'Search and watch the latest official trailer & promos on YouTube.'}
          </p>
        </div>
        <a
          href={youtubeWatchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 transition-colors shadow-lg"
        >
          <span>▶ Watch on YouTube</span>
        </a>
      </div>
    </div>
  );
}
