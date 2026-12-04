'use client';

import { useRef, useState } from 'react';

export default function HeroBackdropVideo({ trailerKey, backdropSrc, title }) {
  const iframeRef = useRef(null);
  const [muted, setMuted] = useState(true);
  const [videoLoaded, setVideoLoaded] = useState(false);

  function toggleAudio() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({
          event: 'command',
          func: nextMuted ? 'mute' : 'unMute',
          args: [],
        }),
        '*'
      );
    } catch {}
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-zinc-950">
      {/* Fallback image: automatically hides once ambient video loads */}
      {backdropSrc && (!trailerKey || !videoLoaded) && (
        <img
          src={backdropSrc}
          alt={title}
          className="absolute inset-0 h-full w-full object-cover opacity-40 transition-opacity duration-500"
        />
      )}

      {trailerKey && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <iframe
            ref={iframeRef}
            onLoad={() => setVideoLoaded(true)}
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&loop=1&playlist=${trailerKey}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
            title={`${title} ambient preview`}
            allow="autoplay; encrypted-media"
            className="absolute left-1/2 top-1/2 h-[160%] w-[160%] min-h-[560px] min-w-[1000px] -translate-x-1/2 -translate-y-1/2 object-cover opacity-55"
          />
        </div>
      )}

      {/* Clean cinematic vignette for text readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/30" />
      <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/85 via-zinc-950/35 to-transparent" />

      {trailerKey && (
        <button
          type="button"
          onClick={toggleAudio}
          aria-label={muted ? 'Unmute background video' : 'Mute background video'}
          className="absolute bottom-5 right-5 z-20 inline-flex items-center gap-2 rounded-full border border-white/15 bg-zinc-950/85 px-3.5 py-2 text-xs font-semibold text-zinc-200 backdrop-blur-md hover:border-amber-400/60 hover:text-amber-400 transition-colors"
        >
          {muted ? (
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg className="h-4 w-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
          <span className="hidden sm:inline">{muted ? 'Unmute Preview' : 'Sound On'}</span>
        </button>
      )}
    </div>
  );
}
