import { notFound } from 'next/navigation';
import { getMediaBySlug, getSimilarMedia, getTmdbImage } from '../../../lib/supabase';
import { buildTitleMetadata, buildTitleSchemas, buildTitleFaqs } from '../../../lib/seo';
import SmartTrailer from '../../../components/SmartTrailer';
import UserRatingBox from '../../../components/UserRatingBox';
import MediaCard from '../../../components/MediaCard';

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const resolved = await Promise.resolve(params);
  const item = await getMediaBySlug(resolved.slug);
  if (!item) return { title: 'Title Not Found' };
  return buildTitleMetadata(item);
}

export default async function TitleDetailPage({ params }) {
  const resolved = await Promise.resolve(params);
  const item = await getMediaBySlug(resolved.slug);
  if (!item) notFound();

  const [similar, schemas, faqs] = await Promise.all([
    getSimilarMedia(item),
    Promise.resolve(buildTitleSchemas(item)),
    Promise.resolve(buildTitleFaqs(item)),
  ]);

  const posterUrl = getTmdbImage(item.poster_path, 'w500');
  const backdropUrl = getTmdbImage(item.backdrop_path, 'w1280');

  return (
    <article className="pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas) }}
      />

      {/* Hero Backdrop Banner */}
      <div className="relative border-b border-zinc-800/80 bg-zinc-900">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={`${item.title} Backdrop`}
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/80 to-zinc-950/40" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:py-12">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            {/* Poster */}
            <div className="w-48 sm:w-60 shrink-0 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl mx-auto md:mx-0">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`${item.title} Poster`}
                  className="h-auto w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[2/3] items-center justify-center p-4 text-center text-sm text-zinc-400">
                  {item.title}
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex-1 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-md bg-amber-500 px-2.5 py-0.5 text-black uppercase">
                    {item.media_type === 'tv' ? 'Web Series' : 'Movie'}
                  </span>
                  {item.release_year && (
                    <span className="rounded-md bg-zinc-800 px-2.5 py-0.5 text-zinc-300">
                      {item.release_year}
                    </span>
                  )}
                  {item.runtime && (
                    <span className="rounded-md bg-zinc-800 px-2.5 py-0.5 text-zinc-300">
                      {item.runtime} min
                    </span>
                  )}
                  {item.seasons_count && (
                    <span className="rounded-md bg-zinc-800 px-2.5 py-0.5 text-zinc-300">
                      {item.seasons_count} Seasons
                    </span>
                  )}
                  {item.original_language && (
                    <span className="rounded-md bg-zinc-800 px-2.5 py-0.5 uppercase text-zinc-300">
                      {item.original_language}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
                  {item.title}
                </h1>

                {item.tagline && (
                  <p className="text-sm italic text-amber-400/90">&ldquo;{item.tagline}&rdquo;</p>
                )}
              </div>

              {/* Ratings Row */}
              <div className="flex flex-wrap gap-3">
                {item.imdb_rating && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2">
                    <div className="text-[11px] font-semibold uppercase text-amber-300">IMDb Rating</div>
                    <div className="text-lg font-extrabold text-white">
                      ★ {item.imdb_rating}
                      <span className="text-xs font-normal text-zinc-400">/10</span>
                    </div>
                  </div>
                )}

                {item.rotten_tomatoes && (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2">
                    <div className="text-[11px] font-semibold uppercase text-red-300">Rotten Tomatoes</div>
                    <div className="text-lg font-extrabold text-white">{item.rotten_tomatoes}</div>
                  </div>
                )}

                {item.tmdb_rating > 0 && (
                  <div className="rounded-xl border border-zinc-700 bg-zinc-900/90 px-4 py-2">
                    <div className="text-[11px] font-semibold uppercase text-zinc-400">Community Score</div>
                    <div className="text-lg font-extrabold text-white">
                      {item.tmdb_rating}
                      <span className="text-xs font-normal text-zinc-400">/10</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Genres */}
              {item.genres?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {item.genres.map((g) => (
                    <span
                      key={g.id || g.name}
                      className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300"
                    >
                      {g.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Story / Overview */}
              {item.overview && (
                <div className="space-y-1.5">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
                    Storyline
                  </h2>
                  <p className="text-sm sm:text-base leading-relaxed text-zinc-200 max-w-3xl">
                    {item.overview}
                  </p>
                </div>
              )}

              {/* OTT Providers */}
              <div className="space-y-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
                  Where to Watch in India
                </h2>
                {item.ott_providers?.length > 0 ? (
                  <div className="flex flex-wrap gap-3">
                    {item.ott_providers.map((p) => (
                      <div
                        key={p.provider_id}
                        className="flex items-center gap-2.5 rounded-xl border border-emerald-700/50 bg-emerald-950/40 px-3.5 py-2"
                      >
                        {p.logo_path && (
                          <img
                            src={getTmdbImage(p.logo_path, 'w92')}
                            alt={p.provider_name}
                            className="h-6 w-6 rounded-md"
                          />
                        )}
                        <span className="text-sm font-semibold text-emerald-200">
                          {p.provider_name}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">
                    Currently playing in theatres or awaiting Indian OTT streaming announcement.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="mx-auto max-w-7xl px-4 pt-8 space-y-12">
        {/* Trailer & User Rating */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-xl font-bold text-white">Official Trailer</h2>
            <SmartTrailer
              title={item.title}
              releaseYear={item.release_year}
              trailerKey={item.trailer_key}
              isEmbeddable={item.is_embeddable}
              backdropPath={item.backdrop_path}
            />
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-white">Audience Verdict</h2>
            <UserRatingBox
              mediaId={item.id}
              initialAvg={item.site_rating_avg}
              initialCount={item.site_rating_count}
            />
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-400">Release Date</span>
                <span className="font-medium text-white">{item.release_date || 'TBA'}</span>
              </div>
              {item.director?.name && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">
                    {item.media_type === 'tv' ? 'Creator' : 'Director'}
                  </span>
                  <span className="font-medium text-white">{item.director.name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zinc-400">Status</span>
                <span className="font-medium text-white">{item.status || 'Released'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Cast Section */}
        {item.cast_members?.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white">Top Cast</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {item.cast_members.map((actor) => (
                <div
                  key={`${actor.id}-${actor.name}`}
                  className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70"
                >
                  <div className="aspect-[2/3] w-full bg-zinc-800">
                    {actor.profile_path ? (
                      <img
                        src={getTmdbImage(actor.profile_path, 'w185')}
                        alt={actor.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                        No Photo
                      </div>
                    )}
                  </div>
                  <div className="p-2.5">
                    <div className="line-clamp-1 text-xs font-bold text-white">{actor.name}</div>
                    {actor.character && (
                      <div className="line-clamp-1 text-[11px] text-zinc-400 mt-0.5">
                        {actor.character}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Visible FAQ Section (Matches FAQPage Schema) */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white">
            Frequently Asked Questions about {item.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((f, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-2"
              >
                <h3 className="text-sm font-bold text-amber-400">{f.question}</h3>
                <p className="text-sm text-zinc-300 leading-relaxed">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Similar Titles */}
        {similar.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white">
              More {item.media_type === 'tv' ? 'Web Series' : 'Movies'} You May Like
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {similar.map((sim) => (
                <MediaCard key={sim.id} item={sim} />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
