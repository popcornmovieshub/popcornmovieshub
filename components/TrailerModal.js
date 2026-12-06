'use client';

import Link from 'next/link';

export default function TrailerModal({ trailer, onClose }) {
  if (!trailer) return null;

  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${trailer.title} ${trailer.year || ''} official trailer`.trim()
  )}`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-5 backdrop-blur-xl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl overflow-hidden rounded-2xl border border-amber-400/30 bg-zinc-950 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-3.5 py-3 sm:px-5">
          <h3 className="text-xs sm:text-base font-bold text-white line-clamp-1">
            {trailer.title} — Official Trailer
          </h3>
          <div className="flex shrink-0 items-center gap-3">
            {trailer.slug && (
              <Link
                href={`/title/${trailer.slug}`}
                className="text-[11px] sm:text-xs font-bold text-amber-400 hover:underline"
              >
                Open Page &rarr;
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold text-zinc-100 hover:bg-amber-400 hover:text-zinc-950 transition-colors"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {trailer.youtubeKey ? (
          <div className="relative aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube.com/embed/${trailer.youtubeKey}?autoplay=1&rel=0`}
              title={trailer.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center bg-zinc-950">
            <p className="text-sm sm:text-base font-bold text-white">
              Official embed trailer is not yet available for {trailer.title}
            </p>
            <p className="max-w-md text-xs text-zinc-400">
              You can watch the latest teaser, announcement clip, or promo directly on YouTube.
            </p>
            <a
              href={youtubeSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 transition-colors"
            >
              ▶ Watch on YouTube &rarr;
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
