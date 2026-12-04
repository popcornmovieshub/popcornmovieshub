'use client';

import { useState } from 'react';

export default function SeasonsAccordion({
  tmdbId,
  seasons = [],
  initialSeasonNumber = null,
  initialEpisodes = [],
  totalSeasons = 0,
  totalEpisodes = 0,
}) {
  const [openSeason, setOpenSeason] = useState(initialSeasonNumber);
  const [episodesMap, setEpisodesMap] = useState(() =>
    initialSeasonNumber && initialEpisodes.length > 0
      ? { [initialSeasonNumber]: initialEpisodes }
      : {}
  );
  const [loadingSeason, setLoadingSeason] = useState(null);

  if (!seasons.length && !totalSeasons) return null;

  async function handleToggleSeason(seasonNumber) {
    if (openSeason === seasonNumber) {
      setOpenSeason(null);
      return;
    }

    setOpenSeason(seasonNumber);

    if (!episodesMap[seasonNumber] && tmdbId) {
      setLoadingSeason(seasonNumber);
      try {
        const res = await fetch(
          `/api/episodes?tmdbId=${encodeURIComponent(tmdbId)}&season=${encodeURIComponent(seasonNumber)}`
        );
        const data = await res.json();
        setEpisodesMap((prev) => ({
          ...prev,
          [seasonNumber]: data.episodes || [],
        }));
      } catch {
        setEpisodesMap((prev) => ({ ...prev, [seasonNumber]: [] }));
      } finally {
        setLoadingSeason(null);
      }
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          Seasons &amp; Episodes
        </h2>
        <span className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-bold text-amber-400">
          {totalSeasons || seasons.length} Season{(totalSeasons || seasons.length) === 1 ? '' : 's'}
          {totalEpisodes > 0 ? ` • ${totalEpisodes} Episodes` : ''}
        </span>
      </div>

      <div className="space-y-3">
        {seasons.map((season) => {
          const sNum = season.season_number;
          const isOpen = openSeason === sNum;
          const epList = episodesMap[sNum] || [];
          const year = season.air_date ? String(season.air_date).slice(0, 4) : '';

          return (
            <div
              key={season.id || sNum}
              className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80 transition-colors"
            >
              <button
                type="button"
                onClick={() => handleToggleSeason(sNum)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-zinc-800/50 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800 border border-zinc-700">
                    {season.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w200${season.poster_path}`}
                        alt={season.name || `Season ${sNum}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-black text-zinc-500">
                        S{sNum}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-extrabold text-white">
                        {season.name || `Season ${sNum}`}
                      </h3>
                      {season.vote_average > 0 && (
                        <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-xs font-bold text-amber-400">
                          ★ {Number(season.vote_average).toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-zinc-400">
                      {season.episode_count || 0} episodes{year ? ` • ${year}` : ''}
                    </p>
                    {season.overview && (
                      <p className="text-xs text-zinc-400 line-clamp-1">{season.overview}</p>
                    )}
                  </div>
                </div>

                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-sm font-bold text-zinc-300">
                  {isOpen ? '▲' : '▼'}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-zinc-800 bg-zinc-950/75 p-4 space-y-3">
                  {loadingSeason === sNum ? (
                    <p className="py-4 text-center text-xs font-semibold text-amber-400">
                      Loading Season {sNum} episodes...
                    </p>
                  ) : epList.length === 0 ? (
                    <p className="py-3 text-center text-xs text-zinc-400">
                      Episode details for Season {sNum} will be updated soon.
                    </p>
                  ) : (
                    epList.map((ep) => (
                      <div
                        key={ep.id || ep.episode_number}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                            {ep.still_path ? (
                              <img
                                src={`https://image.tmdb.org/t/p/w300${ep.still_path}`}
                                alt={ep.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                                Ep {ep.episode_number}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-extrabold text-amber-400">
                                Ep {ep.episode_number}
                              </span>
                              <h4 className="text-sm font-bold text-white line-clamp-1">
                                {ep.name}
                              </h4>
                            </div>
                            <p className="text-[11px] text-zinc-500">
                              {ep.air_date || 'Release date TBA'}
                              {ep.runtime ? ` • ${ep.runtime} min` : ''}
                            </p>
                            {ep.overview && (
                              <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed">
                                {ep.overview}
                              </p>
                            )}
                          </div>
                        </div>

                        {ep.vote_average > 0 && (
                          <div className="shrink-0 self-start sm:self-center rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-extrabold text-amber-400">
                            ★ {Number(ep.vote_average).toFixed(1)}
                            <span className="text-[10px] font-normal text-zinc-500">/10</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
