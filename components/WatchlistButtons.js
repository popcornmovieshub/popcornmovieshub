'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseClient } from '../lib/supabaseClient';

export default function WatchlistButtons({ mediaId }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function loadStatus() {
      const { data } = await supabaseClient.auth.getUser();
      const currentUser = data?.user || null;
      setUser(currentUser);

      if (currentUser && mediaId) {
        const { data: row } = await supabaseClient
          .from('user_watchlist')
          .select('list_type')
          .eq('user_id', currentUser.id)
          .eq('media_id', mediaId)
          .maybeSingle();

        if (row?.list_type) {
          setStatus(row.list_type);
        }
      }
    }
    loadStatus();
  }, [mediaId]);

  async function toggleList(targetType) {
    if (!user) {
      router.push('/login');
      return;
    }
    if (busy || !mediaId) return;
    setBusy(true);

    try {
      if (status === targetType) {
        await supabaseClient
          .from('user_watchlist')
          .delete()
          .eq('user_id', user.id)
          .eq('media_id', mediaId);
        setStatus(null);
      } else {
        await supabaseClient.from('user_watchlist').upsert(
          {
            user_id: user.id,
            media_id: mediaId,
            list_type: targetType,
          },
          { onConflict: 'user_id,media_id' }
        );
        setStatus(targetType);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => toggleList('watchlist')}
        className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors ${
          status === 'watchlist'
            ? 'bg-amber-400 text-black'
            : 'bg-amber-400/95 text-black hover:bg-amber-300'
        }`}
      >
        <span>{status === 'watchlist' ? '✓' : '+'}</span>
        <span>{status === 'watchlist' ? 'In Watchlist' : 'Add to Watchlist'}</span>
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => toggleList('watched')}
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${ status === 'watched' ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300' }`} > <span>✓</span> <span>{status === 'watched' ? 'Marked as Watched' : 'Mark as Watched'}</span> </button> </div> ); } ```  ---  ### Step 3.2: Anti-Spam User Reviews & Rating Component (`components/ReviewSection.js`) Banayein  1. GitHub par **`components`** folder kholein → **Add file** → **Create new file**. 2. File name likhein: **`ReviewSection.js`** 3. Yeh code paste karke **Commit changes** dabayein:  ```javascript 'use client';  import { useEffect, useState } from 'react'; import Link from 'next/link'; import { supabaseClient } from '../lib/supabaseClient';  const CLIENT_LINK_CHECK = /(https?:\/\/\vert{}www\.\vert{}t\.me\/\vert{}wa\.me\/\vert{}bit\.ly\/\vert{}[a-zA-Z0-9-]+\.(com\vert{}in\vert{}net\vert{}org\vert{}co\vert{}io\vert{}xyz\vert{}me\vert{}info\vert{}biz\vert{}tv\vert{}online\vert{}site\vert{}store\vert{}vip\vert{}pro\vert{}link\vert{}click)\b)/i;  export default function ReviewSection({ mediaId, title }) { const [user, setUser] = useState(null); const [reviews, setReviews] = useState([]); const [rating, setRating] = useState(9); const [reviewText, setReviewText] = useState(''); const [submitting, setSubmitting] = useState(false); const [feedback, setFeedback] = useState({ type: '', text: '' });  async function fetchReviews() { if (!mediaId) return; const { data } = await supabaseClient .from('user_reviews') .select('id, user_name, rating, review_text, created_at') .eq('media_id', mediaId) .order('created_at', { ascending: false }) .limit(30);  setReviews(data \vert{}\vert{} []); }  useEffect(() => { supabaseClient.auth.getUser().then(({ data }) => { setUser(data?.user \vert{}\vert{} null); }); fetchReviews(); }, [mediaId]);  async function handleSubmit(e) { e.preventDefault(); setFeedback({ type: '', text: '' });  const cleanText = reviewText.trim(); if (cleanText.length < 10) { setFeedback({ type: 'error', text: 'Please write at least 10 characters.' }); return; } if (CLIENT_LINK_CHECK.test(cleanText)) { setFeedback({ type: 'error', text: 'External URLs, domains, and promotional links are blocked to prevent spam.', }); return; }  setSubmitting(true); try { const { data: sessionData } = await supabaseClient.auth.getSession(); const token = sessionData?.session?.access_token;  if (!token) { setFeedback({ type: 'error', text: 'Session expired. Please sign in again.' }); return; }  const res = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          media_id: mediaId,
          rating,
          review_text: cleanText,
        }),
      });

      const result = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: result.error || 'Could not post review.' });
      } else {
        setFeedback({ type: 'success', text: 'Your verified review is live!' });
        setReviewText('');
        await fetchReviews();
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  const avgUserRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : null;

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-4">
        <div>
          <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            User Reviews &amp; Ratings
          </h2>
          <p className="text-xs text-zinc-400 mt-1 pl-4">
            Verified community reviews for {title} (links &amp; spam are automatically blocked)
          </p>
        </div>

        {avgUserRating && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300">
            Community Score: ★ {avgUserRating}/10 ({reviews.length}{' '}
            {reviews.length === 1 ? 'review' : 'reviews'})
          </div>
        )}
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-white">
              Rate &amp; Review as{' '}
              <span className="text-amber-400">
                {user.user_metadata?.full_name || user.email?.split('@')[0]}
              </span>
            </span>

            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className={`h-7 w-7 rounded-lg text-xs font-extrabold transition-colors ${
                    rating >= num
                      ? 'bg-amber-400 text-black'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={3}
            required
            maxLength={1000}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="Share your honest thoughts on the story, acting, direction, or music (no URLs or links allowed)..."
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900 p-3.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
          />

          {feedback.text && (
            <p
              className={`text-xs font-medium ${
                feedback.type === 'error' ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-zinc-500">{reviewText.length}/1000 characters</span>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-black hover:bg-amber-300 disabled:opacity-50"
            >
              {submitting ? 'Posting...' : 'Post Verified Review'}
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-zinc-300">
            Want to rate <strong className="text-white">{title}</strong> or post a review? Sign in with your free account.
          </p>
          <Link
            href="/login"
            className="shrink-0 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-black hover:bg-amber-300"
          >
            Sign In to Review
          </Link>
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="text-sm text-zinc-400">
          No user reviews yet. Be the first verified viewer to share your rating!
        </p>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/20 text-xs font-bold text-amber-400">
                    {rev.user_name?.[0]?.toUpperCase() || 'U'}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-white">{rev.user_name}</span>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Verified User
                  </span>
                </div>
                <span className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-extrabold text-amber-400">
                  ★ {rev.rating}/10
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{rev.review_text}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
