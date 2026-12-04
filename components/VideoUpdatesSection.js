'use client';

import { useState } from 'react';

export default function VideoUpdatesSection({ title, releaseYear, videos = [] }) {
  const [filter, setFilter] = useState('all');
  const [activeKey, setActiveKey] = useState(videos[0]?.key || null);

  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${title} ${releaseYear || ''} trailer songs interview latest update`
  )}`;

  const filtered = videos.filter((v) => {
    const t = String(v.type || '').toLowerCase();
    if (filter === 'trailers') return t.includes('trailer') || t.includes('teaser');
    if (filter === 'clips') return t.includes('clip') || t.includes('featurette');
    if (filter === 'bts') return t.includes('behind');
    return true;
  });

  const currentVideo =
    filtered.find((v) => v.key === activeKey) || filtered[0] || videos[0] || null;

  return (
    <section id="videos-section" className="rounded-3xl border border-zinc-800 bg-zinc-900/65 p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            Trailers, Songs &amp; Latest Videos
          </h2>
          <p className="text-xs text-zinc-400 mt-1 pl-4">
            Official trailers, promos, songs, and latest YouTube updates for {title}
          </p>
        </div>

        <a
          href={ytSearchUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20 transition-colors"
        >
          <span>▶</span>
          <span>Latest YouTube News &amp; Interviews ↗</span>
        </a>
      </div>

      {videos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: `All Videos (${videos.length})` },
            { key: 'trailers', label: 'Trailers & Teasers' },
            { key: 'clips', label: 'Clips & Promos' },
            { key: 'bts', label: 'Behind the Scenes' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                filter === tab.key
                  ? 'bg-amber-400 text-black'
                  : 'border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {currentVideo ? (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black aspect-video shadow-xl">
            <iframe
              src={`https://www.youtube.com/embed/${currentVideo.key}?rel=0`}
              title={currentVideo.name || title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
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
                    className={`group overflow-hidden rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-amber-400 bg-zinc-800/80'
                        : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
                    }`}
                  >
                    <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                      <img
                        src={`https://img.youtube.com/vi/${vid.key}/hqdefault.jpg`}
                        alt={vid.name}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-lg text-white">
                        ▶
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="text-[10px] font-bold uppercase text-amber-400">
                        {vid.type || 'Video'}
                      </span>
                      <p className="text-xs font-bold text-white line-clamp-1">{vid.name}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-6 text-center space-y-3">
          <p className="text-xs sm:text-sm text-zinc-400">
            Official YouTube embeds for {title} are being indexed. Watch the latest trailers, songs, and cast interviews directly on YouTube:
          </p>
          <a
            href={ytSearchUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-block rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-black hover:bg-amber-300"
          >
            Search {title} Videos on YouTube ↗
          </a>
        </div>
      )}
    </section>
  );
}
