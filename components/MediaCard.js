import Link from 'next/link';

export default function MediaCard({ item, rank }) {
  const rating = item.imdb_rating || item.tmdb_rating;
  const year =
    item.release_year || (item.release_date ? String(item.release_date).slice(0, 4) : '');
  const typeLabel = item.media_type === 'tv' ? 'Series' : 'Movie';

  return (
    <Link
      href={`/title/${item.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/75 hover:border-amber-400/60 transition-all"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-800">
        {item.poster_url ? (
          <img
            src={item.poster_url}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
            {item.title}
          </div>
        )}

        {typeof rank === 'number' && (
          <span className="absolute left-2 top-2 rounded-lg bg-amber-400 px-2 py-0.5 text-xs font-black text-black shadow">
            #{rank}
          </span>
        )}

        <span className="absolute right-2 top-2 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-200 backdrop-blur-sm">
          {typeLabel}
        </span>

        {rating && Number(rating) > 0 && (
          <span className="absolute bottom-2 left-2 rounded-md bg-black/80 px-2 py-0.5 text-xs font-bold text-amber-400 backdrop-blur-sm">
            ★ {Number(rating).toFixed(1)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="text-sm font-bold text-white line-clamp-1 group-hover:text-amber-400 transition-colors">
          {item.title}
        </h3>
        <div className="mt-1 flex items-center justify-between text-xs text-zinc-400">
          <span>{year || 'TBA'}</span>
          {item.original_language && (
            <span className="uppercase text-[10px] font-semibold text-zinc-500">
              {item.original_language}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
