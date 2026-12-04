'use client';

import { useState } from 'react';

export default function SeasonsAccordion({
  tmdbId,
  title = '',
  releaseYear = '',
  seasons = [],
  initialSeasonNumber = null,'use client';

import { useEffect, useState } from 'react';

export default function SeasonsAccordion({
  tmdbId,
  title = '',
  releaseYear = '',
  seasons = [],
  initialSeasonNumber = null,
  initialEpisodes = [],
  totalSeasons = 0,
  totalEpisodes = 0,
}) {
  const normalizedSeasons =
    seasons.length > 0
      ? seasons
      : totalSeasons > 0
      ? Array.from({ length: totalSeasons }, (_, i) => ({
          id: i + 1,
          season_number: i + 1,
          name: `Season ${i + 1}`,
          episode_count: 0,
          air_date: '',
          poster_path: null,
          overview: '',
          vote_average: 0,
        }))
      : [];

  const defaultSeason = initialSeasonNumber || normalizedSeasons[0]?.season_number || null;

  const [openSeason, setOpenSeason] = useState(defaultSeason);
  const [episodesMap, setEpisodesMap] = useState(() =>
    initialSeasonNumber && initialEpisodes.length > 0
      ? { [initialSeasonNumber]: initialEpisodes }
      : {}
  );
  const [loadingSeason, setLoadingSeason] = useState(null);

  async function fetchSeasonEpisodes(seasonNumber) {
    if (!seasonNumber || episodesMap[seasonNumber]) return;
    setLoadingSeason(seasonNumber);
    try {
      const params = new URLSearchParams({
        season: String(seasonNumber),
        title: String(title || ''),
        year: String(releaseYear || ''),
      });
      if (tmdbId) params.set('tmdbId', String(tmdbId));

      const res = await fetch(`/api/episodes?${params.toString()}`);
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

  useEffect(() => {
    if (openSeason && !episodesMap[openSeason]) {
      fetchSeasonEpisodes(openSeason);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSeason]);

  if (normalizedSeasons.length === 0) return null;

  function handleToggleSeason(seasonNumber) {
    if (openSeason === seasonNumber) {
      setOpenSeason(null);
      return;
    }
    setOpenSeason(seasonNumber);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
          Seasons &amp; Episodes
        </h2>
        <span className="rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300">
          {totalSeasons || normalizedSeasons.length} Season{(totalSeasons || normalizedSeasons.length) === 1 ? '' : 's'}
          {totalEpisodes > 0 ? ` • ${totalEpisodes} Episodes` : ''}
        </span>
      </div>

      <div className="space-y-2.5">
        {normalizedSeasons.map((season) => {
          const sNum = season.season_number;
          const isOpen = openSeason === sNum;
          const epList = episodesMap[sNum] || [];
          const year = season.air_date ? String(season.air_date).slice(0, 4) : '';
          const epCount = season.episode_count || epList.length;

          return (
            <div
              key={season.id || sNum}
              className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70 transition-colors"
            >
              <button
                type="button"
                onClick={() => handleToggleSeason(sNum)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800 border border-white/10">
                    {season.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w200${season.poster_path}`}
                        alt={season.name || `Season ${sNum}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-400">
                        S{sNum}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        {season.name || `Season ${sNum}`}
                      </h3>
                      {season.vote_average > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2 py-0.5 text-xs font-bold text-amber-400">
                          <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                          {Number(season.vote_average).toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-zinc-400">
                      {epCount > 0 ? `${epCount} episodes` : 'Expand to view episodes'}
                      {year ? ` • ${year}` : ''}
                    </p>
                    {season.overview && (
                      <p className="text-xs text-zinc-400 line-clamp-1">{season.overview}</p>
                    )}
                  </div>
                </div>

                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-950 text-zinc-300">
                  <svg
                    className={`h-4 w-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-white/10 bg-zinc-950/80 p-4 space-y-3">
                  {loadingSeason === sNum ? (
                    <p className="py-5 text-center text-xs font-medium text-amber-400">
                      Loading Season {sNum} episodes...
                    </p>
                  ) : epList.length === 0 ? (
                    <p className="py-4 text-center text-xs text-zinc-400">
                      Episode details for Season {sNum} will be updated soon.
                    </p>
                  ) : (
                    epList.map((ep) => (
                      <div
                        key={ep.id || ep.episode_number}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-xl border border-white/10 bg-zinc-900/60 p-3"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-zinc-800 border border-white/5">
                            {ep.still_path ? (
                              <img
                                src={`https://image.tmdb.org/t/p/w300${ep.still_path}`}
                                alt={ep.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-zinc-500">
                                Ep {ep.episode_number}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-amber-400">
                                Ep {ep.episode_number}
                              </span>
                              <h4 className="text-sm font-semibold text-white line-clamp-1">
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
                          <div className="shrink-0 self-start sm:self-center inline-flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-amber-400">
                            <svg className="h-3.5 w-3.5 fill-amber-400" viewBox="0 0 24 24">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            <span>{Number(ep.vote_average).toFixed(1)}</span>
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
  initialEpisodes = [],
  totalSeasons = 0,
  totalEpisodes = 0,
}) {
  const normalizedSeasons =
    seasons.length > 0
      ? seasons
      : totalSeasons > 0
      ? Array.from({ length: totalSeasons }, (_, i) => ({
          id: i + 1,
          season_number: i + 1,
          name: `Season ${i + 1}`,
          episode_count: 0,
          air_date: '',
          poster_path: null,
          overview: '',
          vote_average: 0,
        }))
      : [];

  const [openSeason, setOpenSeason] = useState(
    initialSeasonNumber || normalizedSeasons[0]?.season_number || null
  );
  const [episodesMap, setEpisodesMap] = useState(() =>
    initialSeasonNumber && initialEpisodes.length > 0
      ? { [initialSeasonNumber]: initialEpisodes }
      : {}
  );
  const [loadingSeason, setLoadingSeason] = useState(null);

  if (normalizedSeasons.length === 0) return null;

  async function handleToggleSeason(seasonNumber) {
    if (openSeason === seasonNumber) {
      setOpenSeason(null);
      return;
    }

    setOpenSeason(seasonNumber);

    if (!episodesMap[seasonNumber]) {
      setLoadingSeason(seasonNumber);
      try {
        const params = new URLSearchParams({
          season: String(seasonNumber),
          title: String(title || ''),
          year: String(releaseYear || ''),
        });
        if (tmdbId) params.set('tmdbId', String(tmdbId));

        const res = await fetch(`/api/episodes?${params.toString()}`);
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
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
          Seasons &amp; Episodes
        </h2>
        <span className="rounded-lg border border-white/10 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300">
          {totalSeasons || normalizedSeasons.length} Season{(totalSeasons || normalizedSeasons.length) === 1 ? '' : 's'}
          {totalEpisodes > 0 ? ` • ${totalEpisodes} Episodes` : ''}
        </span>
      </div>

      <div className="space-y-2.5">
        {normalizedSeasons.map((season) => {
          const sNum = season.season_number;
          const isOpen = openSeason === sNum;
          const epList = episodesMap[sNum] || [];
          const year = season.air_date ? String(season.air_date).slice(0, 4) : '';
          const epCount = season.episode_count || epList.length;

          return (
            <div
              key={season.id || sNum}
              className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70 transition-colors"
            >
              <button
                type="button"
                onClick={() => handleToggleSeason(sNum)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800 border border-white/10">
                    {season.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w200${season.poster_path}`}
                        alt={season.name || `Season ${sNum}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-400">
                        S{sNum}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        {season.name || `Season ${sNum}`}
                      </h3>
                      {season.vote_average > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2 py-0.5 text-xs font-bold text-amber-400">
                          <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                          {Number(season.vote_average).toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-zinc-400">
                      {epCount > 0 ? `${epCount} episodes` : 'Click to view episodes'}
                      {year ? ` • ${year}` : ''}
                    </p>
                    {season.overview && (
                      <p className="text-xs text-zinc-400 line-clamp-1">{season.overview}</p>
                    )}
                  </div>
                </div>

                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-950 text-zinc-300">
                  <svg
                    className={`h-4 w-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-white/10 bg-zinc-950/80 p-4 space-y-3">
                  {loadingSeason === sNum ? (
                    <p className="py-5 text-center text-xs font-medium text-amber-400">
                      Loading Season {sNum} episodes...
                    </p>
                  ) : epList.length === 0 ? (
                    <p className="py-4 text-center text-xs text-zinc-400">
                      Episode details for Season {sNum} will be updated soon.
                    </p>
                  ) : (
                    epList.map((ep) => (
                      <div
                        key={ep.id || ep.episode_number}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-xl border border-white/10 bg-zinc-900/60 p-3"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-zinc-800 border border-white/5">
                            {ep.still_path ? (
                              <img
                                src={`https://image.tmdb.org/t/p/w300${ep.still_path}`}
                                alt={ep.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-zinc-500">
                                Ep {ep.episode_number}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-amber-400">
                                Ep {ep.episode_number}
                              </span>
                              <h4 className="text-sm font-semibold text-white line-clamp-1">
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
                          <div className="shrink-0 self-start sm:self-center inline-flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-amber-400">
                            <svg className="h-3.5 w-3.5 fill-amber-400" viewBox="0 0 24 24">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            <span>{Number(ep.vote_average).toFixed(1)}</span>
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
