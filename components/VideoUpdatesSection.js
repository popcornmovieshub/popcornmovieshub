'use client';

import { useEffect, useState } from 'react';

export default function VideoUpdatesSection({ title, videos = [] }) {
  const [filter, setFilter] = useState('all');
  const [activeKey, setActiveKey] = useState(videos[0]?.key || null);
  const [autoRotate, setAutoRotate] = useState(false);

  const filtered = videos.filter((v) => {
    const t = String(v.type || '').toLowerCase();
    if (filter === 'trailers') return t.includes('trailer') || t.includes('teaser');
    if (filter === 'clips') return t.includes('clip') || t.includes('featurette');
    if (filter === 'bts') return t.includes('behind');
    return true;
  });

  const activeIndex = Math.max(
    0,
    filtered.findIndex((v) => v.key === activeKey)
  );
  const currentVideo = filtered[activeIndex] || filtered[0] || videos[0] || null;

  useEffect(() => {
    if (!autoRotate || filtered.length <= 1) return;
    const timer = setInterval(() => {
      const nextIdx = (activeIndex + 1) % filtered.length;
      if (filtered[nextIdx]?.key) {
        setActiveKey(filtered[nextIdx].key);
      }
    }, 25000);
    return () => clearInterval(timer);
  }, [autoRotate, activeIndex, filtered]);

  function handleNextVideo() {
    if (filtered.length <= 1) return;
    const nextIdx = (activeIndex + 1) % filtered.length;
    if (filtered[nextIdx]?.key) {
      setActiveKey(filtered[nextIdx].key);
    }
  }

  if (!currentVideo) return null;

  return (
    <section className="rounded-2xl border border-white/10 bg-zinc-900/65 p-5 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Videos, Songs &amp; Latest Clips
          </h2>
          <p className="text-xs text-zinc-400 mt-1 pl-4">
            Watch embedded trailers, songs, featurettes, and behind-the-scenes clips right here
          </p>
        </div>

        {filtered.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRotate(!autoRotate)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                autoRotate
                  ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                  : 'border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
              }`}
            >
              Auto-Cycle: {autoRotate ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={handleNextVideo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white hover:border-amber-400/60 hover:text-amber-400 transition-colors"
            >
              <span>Next Clip</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5 4 15 12 5 20 5 4" />
                <line x1="19" y1="5" x2="19" y2="19" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: `All Videos (${videos.length})` },
          { key: 'trailers', label: 'Trailers & Teasers' },
          { key: 'clips', label: 'Songs & Clips' },
          { key: 'bts', label: 'Behind the Scenes' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.key
                ? 'bg-amber-400 text-black'
                : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black aspect-video shadow-2xl">
          <iframe
            src={`https://www.youtube.com/embed/${currentVideo.key}?rel=0`}
            title={currentVideo.name || title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="font-semibold text-white">{currentVideo.name}</span>
          <span>
            Clip {activeIndex + 1} of {filtered.length}
          </span>
        </div>

        {filtered.length > 1 && (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
            {filtered.slice(0, 12).map((vid) => {
              const isSelected = currentVideo.key === vid.key;
              return (
                <button
                  key={vid.key}
                  type="button"
                  onClick={() => setActiveKey(vid.key)}
                  className={`group overflow-hidden rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'border-amber-400 bg-zinc-800/80'
                      : 'border-white/10 bg-zinc-950/75 hover:border-white/25'
                  }`}
                >
                  <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                    <img
                      src={`https://img.youtube.com/vi/${vid.key}/hqdefault.jpg`}
                      alt={vid.name}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/75 border border-white/20 text-white">
                        <svg className="h-4 w-4 fill-white ml-0.5" viewBox="0 0 24 24">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      </span>
                    </span>
                  </div>
                  <div className="p-2.5 space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      {vid.type || 'Video'}
                    </span>
                    <p className="text-xs font-semibold text-white line-clamp-1">{vid.name}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
