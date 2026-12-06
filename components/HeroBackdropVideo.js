'use client';

import { useState } from 'react';

export default function HeroBackdropVideo({ trailerKey, backdropSrc, title }) {
  const [videoReady, setVideoReady] = useState(false);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-zinc-950">
      {/* Crisp Responsive Backdrop Image (Primary on Mobile, Fallback on Desktop) */}
      {backdropSrc && (
        <img
          src={backdropSrc}
          alt={title || 'Backdrop'}
          className="h-full w-full object-cover object-center opacity-35 sm:opacity-40 scale-105 blur-[2px] md:blur-0"
        />
      )}

      {/* Desktop-Only Widescreen Ambient Video (Hidden on Mobile for Speed & Fit) */}
      {trailerKey && (
        <div
          className={`hidden md:block absolute inset-0 overflow-hidden transition-opacity duration-700 ${
            videoReady ? 'opacity-40' : 'opacity-0'
          }`}
        >
          <iframe
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailerKey}&modestbranding=1&showinfo=0&rel=0&playsinline=1`}
            title={`${title} Ambient Preview`}
            allow="autoplay; encrypted-media"
            onLoad={() => setVideoReady(true)}
            className="absolute top-1/2 left-1/2 h-[56.25vw] min-h-full w-[177.77vh] min-w-full -translate-x-1/2 -translate-y-1/2 border-0"
          />
        </div>
      )}

      {/* Multi-Layer Cinema Vignette for High Text Readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/40" />
      <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/90 via-zinc-950/40 to-transparent" />
    </div>
  );
}
