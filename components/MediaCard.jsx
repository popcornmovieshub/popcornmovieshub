import Link from 'next/link';
import { getTmdbImage } from '../lib/supabase';

export default function MediaCard({ item }) {
  const posterUrl = getTmdbImage(item.poster_path, 'w500');
  const displayRating = item.imdb_rating || (item.tmdb_rating > 0 ? item.tmdb_rating : null);
  const ratingLabel = item.imdb_rating ? 'IMDb' : 'Score';

  return (
    <Link
      href={`/title/${item.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-xl bg-zinc-900 border border-zinc-800/80 hover:border-amber-500/60 transition-all duration-200 hover:-translate-y-1 shadow-md"
    >
      <div className="relative aspect-[2/3] w-full bg-zinc-800 overflow-hidden">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={`${item.title} (${item.release_year || 'Upcoming'}) Poster`}
            loading="lazy"
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-zinc-400">
            {item.title}
          </div>
        )}

        <span className="absolute top-2 left-2 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-200 backdrop-blur-sm">
          {item.media_type === 'tv' ? 'Series' : 'Movie'}
        </span>

        {displayRating && (
          <span className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-amber-500 px-2 py-0.5 text-xs font-bold text-black shadow">
            ★ {displayRating}
            <span className="text-[10px] font-semibold opacity-80">{ratingLabel}</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-white group-hover:text-amber-400 transition-colors">
          {item.title}
        </h3>
        <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-400">
          <span>{item.release_year || 'TBA'}</span>
          {item.ott_providers?.length > 0 ? (
            <span className="truncate max-w-[110px] rounded bg-emerald-950/80 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-800/50">
              {item.ott_providers[0].provider_name}
            </span>
          ) : (
            <span className="text-[11px] uppercase text-zinc-500">
              {item.original_language}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
