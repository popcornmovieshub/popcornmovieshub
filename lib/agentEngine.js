import { revalidatePath } from 'next/cache';
import { createClient } from '@supabase/supabase-js';

const DAILY_LIMITS = {
  stories: 10,
  celebs: 12,
  titles: 15,
};

const ACTIVE_HOURS_IST = {
  startHour: 9,  // 9:00 AM IST
  endHour: 22,   // 10:00 PM IST
};

export function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase URL or Service Role Key missing in Vercel Environment Variables');
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function resolveTmdbImg(path, size = 'w780') {
  if (!path) return '';
  if (String(path).startsWith('http')) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith('/') ? '' : '/'}${path}`;
}

function truncate(str, len = 175) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= len) return clean;
  return clean.slice(0, len - 3).trim() + '...';
}

function detectIndustry(originalLang, originCountries = []) {
  const lang = String(originalLang || '').toLowerCase();
  if (['te', 'ta', 'ml', 'kn'].includes(lang)) return 'South';
  if (lang === 'hi' || originCountries.includes('IN')) return 'Bollywood';
  return 'Hollywood';
}

function buildTrendReason({ type, title, releaseDate, industry, sourceTag }) {
  const today = new Date().toISOString().slice(0, 10);
  if (type === 'person') {
    return `${title} is spiking in ${sourceTag} entertainment searches (${industry}) with renewed interest around recent & upcoming projects.`;
  }
  if (releaseDate && releaseDate >= today) {
    return `Upcoming ${industry} release (${releaseDate}) trending in ${sourceTag} searches for trailer, cast & release updates.`;
  }
  return `Trending ${industry} title in ${sourceTag} searches for storyline, full star cast & OTT streaming details.`;
}

export async function writeAgentLog(
  supabase,
  {
    action_type,
    entity_type = 'system',
    entity_title = '',
    target_url = '',
    status = 'success',
    details = '',
  }
) {
  try {
    await supabase.from('agent_logs').insert({
      action_type,
      entity_type,
      entity_title,
      target_url,
      status,
      details,
    });
  } catch {
    // Non-blocking log write
  }
}

export function parseTrendsCsvOrText(rawInput) {
  const lines = String(rawInput || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const keywords = [];
  const seen = new Set();

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (i === 0 && /^(trends|query|keyword|topic|search term)/i.test(line)) continue;

    if (line.includes(',')) {
      const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      line = cols.find((c) => c && !/^\d+(\+|K\+|M\+|%)?$/.test(c)) || '';
    }

    const cleaned = line.replace(/^"|"$/g, '').trim();
    if (!cleaned || cleaned.length < 2) continue;

    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(cleaned);
  }

  return keywords.slice(0, 50);
}

export async function fetchMixedLiveTrends() {
  const tmdbKey = process.env.TMDB_API_KEY;

  const fetchRss = async (url, label) => {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PopcornMoviesHubBot/1.0)' },
        cache: 'no-store',
      });
      if (!res.ok) return [];
      const xml = await res.text();
      const matches = [
        ...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/gi),
      ];
      return matches
        .map((m) => String(m[1] || '').replace(/\s[-|–—]\s[^-|–—]+$/, '').trim())
        .filter((t) => t.length >= 2 && t.length <= 45)
        .map((keyword) => ({ keyword, region: label }));
    } catch {
      return [];
    }
  };

  const fetchTmdbTrending = async (endpoint, label) => {
    if (!tmdbKey) return [];
    try {
      const res = await fetch(`https://api.themoviedb.org/3/${endpoint}?api_key=${tmdbKey}`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      const json = await res.json();
      return (json.results || [])
        .slice(0, 8)
        .map((item) => item.title || item.name)
        .filter(Boolean)
        .map((keyword) => ({ keyword, region: label }));
    } catch {
      return [];
    }
  };

  // 80% India (Google Trends IN + Indian Movies/Celebs) + 20% USA/Global Hollywood
  const [inTrends, inMovies, inCelebs, usTrends, globalTrending] = await Promise.all([
    fetchRss('https://trends.google.com/trending/rss?geo=IN', 'India Trends'),
    fetchTmdbTrending('discover/movie?with_origin_country=IN&sort_by=popularity.desc', 'India Cinema'),
    fetchTmdbTrending('trending/person/day', 'Trending Celebs'),
    fetchRss('https://trends.google.com/trending/rss?geo=US', 'USA Trends'),
    fetchTmdbTrending('trending/all/day', 'Global Trending'),
  ]);

  const mixed = [
    ...inTrends.slice(0, 10),
    ...inMovies.slice(0, 8),
    ...inCelebs.slice(0, 6),
    ...usTrends.slice(0, 4),
    ...globalTrending.slice(0, 5),
  ];

  const seen = new Set();
  return mixed.filter((item) => {
    const key = item.keyword.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function analyzeAndQueueTopics(topicItems = []) {
  const tmdbKey = process.env.TMDB_API_KEY;
  if (!tmdbKey) throw new Error('TMDB_API_KEY environment variable missing');

  const supabase = getAdminSupabase();
  const summary = {
    checked: topicItems.length,
    queuedStories: 0,
    queuedCelebs: 0,
    queuedTitles: 0,
    skipped: 0,
    dbError: null,
  };

  for (const entry of topicItems) {
    const keyword = typeof entry === 'string' ? entry : entry.keyword;
    const regionLabel = typeof entry === 'string' ? 'Uploaded CSV' : entry.region || 'Trends';

    try {
      const searchRes = await fetch(
        `https://api.themoviedb.org/3/search/multi?api_key=${tmdbKey}&query=${encodeURIComponent(keyword)}&include_adult=false`
      );
      if (!searchRes.ok) {
        summary.skipped++;
        continue;
      }

      const searchJson = await searchRes.json();
      const match = (searchJson.results || []).find(
        (r) =>
          ['movie', 'tv', 'person'].includes(r.media_type) &&
          (r.popularity || 0) >= 5 &&
          (r.poster_path || r.profile_path)
      );

      if (!match) {
        summary.skipped++;
        await writeAgentLog(supabase, {
          action_type: 'ANALYZE_SKIP',
          entity_type: 'keyword',
          entity_title: keyword,
          status: 'skipped',
          details: `Non-entertainment or low-data keyword ignored (${regionLabel}).`,
        });
        continue;
      }

      // 1. CELEBRITY MATCH
      if (match.media_type === 'person') {
        const pRes = await fetch(
          `https://api.themoviedb.org/3/person/${match.id}?api_key=${tmdbKey}&append_to_response=combined_credits,images`
        );
        if (!pRes.ok) continue;
        const person = await pRes.json();

        const portraits = (person.images?.profiles || [])
          .slice(0, 4)
          .map((img) => resolveTmdbImg(img.file_path, 'h632'));
        const mainPortrait = portraits[0] || resolveTmdbImg(person.profile_path, 'h632');
        if (!mainPortrait) {
          summary.skipped++;
          continue;
        }

        const credits = [
          ...(person.combined_credits?.cast || []),
          ...(person.combined_credits?.crew || []),
        ].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

        const topCredit = credits[0];
        const industry = detectIndustry(
          topCredit?.original_language,
          topCredit?.origin_country || []
        );
        const celebSlug = `${toSlug(person.name)}-${person.id}`;
        const targetPath = `/person/${celebSlug}`;
        const storySlug = `${celebSlug}-story`;

        const knownTitles = [];
        const seenTitleIds = new Set();
        for (const c of credits) {
          const tName = c.title || c.name;
          if (!tName || seenTitleIds.has(c.id)) continue;
          seenTitleIds.add(c.id);
          knownTitles.push(tName);
          if (knownTitles.length >= 5) break;
        }

        const trendReason = buildTrendReason({
          type: 'person',
          title: person.name,
          industry,
          sourceTag: regionLabel,
        });

        const bio = truncate(
          person.biography ||
            `${person.name} is an acclaimed ${person.known_for_department || 'film'} personality known for ${knownTitles.slice(0, 2).join(', ') || 'major cinema projects'}.`,
          220
        );

        const { data: existingCeleb } = await supabase
          .from('celeb_profiles')
          .select('id, publish_status')
          .eq('slug', celebSlug)
          .maybeSingle();

        if (!existingCeleb) {
          const { error: celebInsertErr } = await supabase.from('celeb_profiles').insert({
            slug: celebSlug,
            tmdb_id: person.id,
            name: person.name,
            industry,
            department: person.known_for_department || 'Acting',
            profile_url: mainPortrait,
            biography: bio,
            known_for_titles: knownTitles,
            trend_reason: trendReason,
            publish_status: 'queued',
            robots_directive: 'noindex, follow',
            in_sitemap: false,
          });
          if (celebInsertErr) {
            summary.dbError = `Supabase Insert Blocked (${celebInsertErr.message}) — Verify SUPABASE_SERVICE_ROLE_KEY in Vercel & Redeploy.`;
            break;
          }
          summary.queuedCelebs++;
        }

        const { data: existingStory } = await supabase
          .from('web_stories')
          .select('id')
          .eq('slug', storySlug)
          .maybeSingle();

        if (!existingStory) {
          const slides = [
            {
              badge: `${industry} • In Spotlight`,
              heading: person.name,
              body: trendReason,
              image: portraits[0] || mainPortrait,
            },
            {
              badge: 'Profile Snapshot',
              heading: `About ${person.name}`,
              body: truncate(bio, 175),
              image: portraits[1] || mainPortrait,
            },
            {
              badge: 'Notable Filmography',
              heading: 'Top Movies & Shows',
              bullets:
                knownTitles.length > 0
                  ? knownTitles.slice(0, 4)
                  : ['Explore full filmography on profile'],
              image: portraits[2] || mainPortrait,
            },
            {
              badge: 'Complete Bio & Credits',
              heading: `Explore ${person.name}`,
              body: 'Tap below to view full movie list, roles, and upcoming releases.',
              image: portraits[3] || mainPortrait,
            },
          ];

          const { error: storyInsertErr } = await supabase.from('web_stories').insert({
            slug: storySlug,
            entity_type: 'person',
            industry,
            tmdb_id: person.id,
            title: person.name,
            headline: `${person.name} — Why Trending, Top Movies & Profile`,
            description: trendReason,
            trend_reason: trendReason,
            poster_url: mainPortrait,
            target_path: targetPath,
            slides_json: slides,
            publish_status: 'queued',
            robots_directive: 'noindex, follow',
            in_sitemap: false,
          });
          if (storyInsertErr) {
            summary.dbError = `Supabase Insert Blocked (${storyInsertErr.message}) — Verify SUPABASE_SERVICE_ROLE_KEY in Vercel & Redeploy.`;
            break;
          }
          summary.queuedStories++;

          await writeAgentLog(supabase, {
            action_type: 'QUEUED_STORY_AND_CELEB',
            entity_type: 'person',
            entity_title: person.name,
            target_url: `/web-stories/${storySlug}`,
            status: 'queued',
            details: `[${industry}] Queued story + celeb profile (noindex applied until drip slot). Reason: ${trendReason}`,
          });
        }
      }

      // 2. MOVIE OR TV SERIES MATCH
      if (match.media_type === 'movie' || match.media_type === 'tv') {
        const mType = match.media_type;
        const dRes = await fetch(
          `https://api.themoviedb.org/3/${mType}/${match.id}?api_key=${tmdbKey}&append_to_response=credits,images&include_image_language=en,hi,te,ta,ml,kn,null`
        );
        if (!dRes.ok) continue;
        const details = await dRes.json();

        const title = details.title || details.name;
        const posters = (details.images?.posters || [])
          .slice(0, 4)
          .map((img) => resolveTmdbImg(img.file_path, 'w780'));
        const mainPoster = posters[0] || resolveTmdbImg(details.poster_path, 'w780');
        const backdrop = resolveTmdbImg(details.backdrop_path || details.poster_path, 'w780');

        if (!title || !mainPoster) {
          summary.skipped++;
          continue;
        }

        const releaseDate = details.release_date || details.first_air_date || '';
        const year = releaseDate ? releaseDate.slice(0, 4) : '';
        const generatedSlug = year ? `${toSlug(title)}-${year}` : toSlug(title);
        const industry = detectIndustry(details.original_language, details.origin_country || []);

        const trendReason = buildTrendReason({
          type: mType,
          title,
          releaseDate,
          industry,
          sourceTag: regionLabel,
        });

        const { data: existingMedia } = await supabase
          .from('media_items')
          .select('slug, publish_status')
          .or(`tmdb_id.eq.${details.id},slug.eq.${generatedSlug}`)
          .maybeSingle();

        let finalSlug = existingMedia?.slug;

        if (!finalSlug) {
          finalSlug = generatedSlug;
          const leadCast = (details.credits?.cast || []).slice(0, 8);
          const keyCrew = (details.credits?.crew || []).slice(0, 4);

          const { error: mediaInsertErr } = await supabase.from('media_items').insert({
            tmdb_id: details.id,
            slug: finalSlug,
            title,
            media_type: mType,
            industry,
            trend_reason: trendReason,
            overview: details.overview || '',
            poster_path: details.poster_path,
            backdrop_path: details.backdrop_path,
            release_date: releaseDate || null,
            vote_average: details.vote_average || 0,
            cast_data: leadCast,
            crew_data: keyCrew,
            publish_status: 'queued',
            in_sitemap: false,
          });
          if (mediaInsertErr) {
            summary.dbError = `Supabase Insert Blocked (${mediaInsertErr.message}) — Verify SUPABASE_SERVICE_ROLE_KEY in Vercel & Redeploy.`;
            break;
          }
          summary.queuedTitles++;

          for (const actor of leadCast.slice(0, 3)) {
            if (!actor?.id || !actor?.name || !actor?.profile_path) continue;
            const aSlug = `${toSlug(actor.name)}-${actor.id}`;
            const { data: hasActor } = await supabase
              .from('celeb_profiles')
              .select('id')
              .eq('slug', aSlug)
              .maybeSingle();

            if (!hasActor) {
              const { error: actorErr } = await supabase.from('celeb_profiles').insert({
                slug: aSlug,
                tmdb_id: actor.id,
                name: actor.name,
                industry,
                department: 'Acting',
                profile_url: resolveTmdbImg(actor.profile_path, 'h632'),
                known_for_titles: [title],
                trend_reason: `Lead cast member in trending ${industry} title ${title}.`,
                publish_status: 'queued',
                robots_directive: 'noindex, follow',
                in_sitemap: false,
              });
              if (!actorErr) summary.queuedCelebs++;
            }
          }
        }

        const storySlug = `${finalSlug}-story`;
        const { data: hasStory } = await supabase
          .from('web_stories')
          .select('id')
          .eq('slug', storySlug)
          .maybeSingle();

        if (!hasStory) {
          const topCastNames = (details.credits?.cast || [])
            .slice(0, 4)
            .map((c) => c.name)
            .filter(Boolean);
          const director = (details.credits?.crew || []).find((c) => c.job === 'Director')?.name;
          const score =
            Number(details.vote_average || 0) > 0
              ? `${Number(details.vote_average).toFixed(1)} / 10`
              : 'Trending Release';

          const slides = [
            {
              badge: `${industry} • ${year || 'Trending'}`,
              heading: title,
              body: trendReason,
              image: posters[0] || mainPoster,
            },
            {
              badge: 'Storyline',
              heading: "What It's About",
              body: truncate(
                details.overview || `Explore plot hook, cast & OTT release updates for ${title}.`,
                175
              ),
              image: posters[1] || backdrop,
            },
            {
              badge: 'Cast & Crew',
              heading: 'Lead Stars',
              body: director ? `Director: ${director}` : '',
              bullets: topCastNames.length > 0 ? topCastNames : ['Full cast available on title page'],
              image: posters[2] || mainPoster,
            },
            {
              badge: 'Release & Rating',
              heading: 'Quick Highlights',
              body: `${releaseDate ? `Release: ${releaseDate} • ` : ''}Audience Score: ${score}. Tap below for OTT & full cast details.`,
              image: posters[3] || backdrop,
            },
          ];

          const { error: mStoryErr } = await supabase.from('web_stories').insert({
            slug: storySlug,
            entity_type: mType,
            industry,
            tmdb_id: details.id,
            title,
            headline: year
              ? `${title} (${year}) — Story, Cast & OTT Release`
              : `${title} — Story, Cast & OTT Release`,
            description: trendReason,
            trend_reason: trendReason,
            poster_url: mainPoster,
            target_path: `/title/${finalSlug}`,
            slides_json: slides,
            publish_status: 'queued',
            robots_directive: 'noindex, follow',
            in_sitemap: false,
          });
          if (mStoryErr) {
            summary.dbError = `Supabase Insert Blocked (${mStoryErr.message}) — Verify SUPABASE_SERVICE_ROLE_KEY in Vercel & Redeploy.`;
            break;
          }
          summary.queuedStories++;

          await writeAgentLog(supabase, {
            action_type: 'QUEUED_MOVIE_STORY',
            entity_type: mType,
            entity_title: title,
            target_url: `/web-stories/${storySlug}`,
            status: 'queued',
            details: `[${industry}] Queued Web Story + linked title/cast. Reason: ${trendReason}`,
          });
        }
      }
    } catch (err) {
      summary.skipped++;
      await writeAgentLog(supabase, {
        action_type: 'ANALYZE_ERROR',
        entity_type: 'keyword',
        entity_title: keyword,
        status: 'error',
        details: err?.message || 'Unexpected error during analysis',
      });
    }
  }

  return summary;
}

export async function runHourlyDripCycle({ force = false } = {}) {
  const supabase = getAdminSupabase();

  const now = new Date();
  const istTime = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const istHour = istTime.getUTCHours();
  const istDateStr = istTime.toISOString().slice(0, 10);
  const startOfIstDayUtc = new Date(`${istDateStr}T00:00:00+05:30`).toISOString();

  if (!force && (istHour < ACTIVE_HOURS_IST.startHour || istHour > ACTIVE_HOURS_IST.endHour)) {
    return {
      ok: true,
      skipped: true,
      reason: `Outside active IST window (${ACTIVE_HOURS_IST.startHour}:00 - ${ACTIVE_HOURS_IST.endHour}:00 IST). Current IST hour: ${istHour}`,
    };
  }

  const [storiesTodayRes, celebsTodayRes, titlesTodayRes] = await Promise.all([
    supabase
      .from('web_stories')
      .select('id', { count: 'exact', head: true })
      .eq('publish_status', 'published')
      .gte('published_at', startOfIstDayUtc),
    supabase
      .from('celeb_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('publish_status', 'published')
      .gte('published_at', startOfIstDayUtc),
    supabase
      .from('media_items')
      .select('id', { count: 'exact', head: true })
      .eq('publish_status', 'published')
      .gte('created_at', startOfIstDayUtc),
  ]);

  const publishedToday = {
    stories: storiesTodayRes.count || 0,
    celebs: celebsTodayRes.count || 0,
    titles: titlesTodayRes.count || 0,
  };

  const results = {
    publishedTodayBefore: publishedToday,
    publishedNow: [],
  };

  const nowIso = new Date().toISOString();

  // 1. Drip 1 Web Story
  if (publishedToday.stories < DAILY_LIMITS.stories) {
    const { data: nextStory } = await supabase
      .from('web_stories')
      .select('*')
      .eq('publish_status', 'queued')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextStory) {
      await supabase
        .from('web_stories')
        .update({
          publish_status: 'published',
          robots_directive: 'index, follow',
          in_sitemap: true,
          published_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', nextStory.id);

      const storyPath = `/web-stories/${nextStory.slug}`;
      results.publishedNow.push({ type: 'story', title: nextStory.title, url: storyPath });

      await writeAgentLog(supabase, {
        action_type: 'DRIP_PUBLISHED_STORY',
        entity_type: 'story',
        entity_title: nextStory.title,
        target_url: storyPath,
        status: 'published',
        details: `Published Web Story (${publishedToday.stories + 1}/${DAILY_LIMITS.stories} today). Added to sitemap-stories.xml & set index, follow.`,
      });
    }
  }

  // 2. Drip 1 Celebrity Profile
  if (publishedToday.celebs < DAILY_LIMITS.celebs) {
    const { data: nextCeleb } = await supabase
      .from('celeb_profiles')
      .select('*')
      .eq('publish_status', 'queued')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextCeleb) {
      await supabase
        .from('celeb_profiles')
        .update({
          publish_status: 'published',
          robots_directive: 'index, follow',
          in_sitemap: true,
          published_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', nextCeleb.id);

      const celebPath = `/person/${nextCeleb.slug}`;
      results.publishedNow.push({ type: 'celeb', title: nextCeleb.name, url: celebPath });

      await writeAgentLog(supabase, {
        action_type: 'DRIP_PUBLISHED_CELEB',
        entity_type: 'person',
        entity_title: nextCeleb.name,
        target_url: celebPath,
        status: 'published',
        details: `Removed noindex -> index, follow (${publishedToday.celebs + 1}/${DAILY_LIMITS.celebs} today) & added to celebrity sitemap.`,
      });
    }
  }

  // 3. Drip 1 Movie / TV Title
  if (publishedToday.titles < DAILY_LIMITS.titles) {
    const { data: nextTitle } = await supabase
      .from('media_items')
      .select('*')
      .eq('publish_status', 'queued')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextTitle) {
      await supabase
        .from('media_items')
        .update({
          publish_status: 'published',
          in_sitemap: true,
        })
        .eq('id', nextTitle.id);

      const titlePath = `/title/${nextTitle.slug}`;
      results.publishedNow.push({ type: 'title', title: nextTitle.title, url: titlePath });

      await writeAgentLog(supabase, {
        action_type: 'DRIP_PUBLISHED_TITLE',
        entity_type: 'movie',
        entity_title: nextTitle.title,
        target_url: titlePath,
        status: 'published',
        details: `Published title page (${publishedToday.titles + 1}/${DAILY_LIMITS.titles} today) & added to sitemap-titles.`,
      });
    }
  }

  try {
    revalidatePath('/sitemap.xml');
    revalidatePath('/sitemap-stories.xml');
    revalidatePath('/web-stories');
  } catch {
    // Ignore outside request context
  }

  return { ok: true, ...results };
}
