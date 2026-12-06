'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseClient } from '../lib/supabaseClient';

const CLIENT_LINK_CHECK =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|[a-zA-Z0-9-]+\.(com|in|net|org|co|io|xyz|me|info|biz|tv|online|site|store|vip|pro|link|click)\b)/i;

function StarIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

function formatReviewDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export default function ReviewSection({ mediaId, title }) {
  const [user, setUser] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(9);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function fetchReviews() {
    if (!mediaId) return;
    const { data } = await supabaseClient
      .from('user_reviews')
      .select('id, user_name, rating, review_text, created_at')
      .eq('media_id', mediaId)
      .order('created_at', { ascending: false })
      .limit(30);

    setReviews(data || []);
  }

  useEffect(() => {
    supabaseClient.auth.getUser().then(({ data }) => {
      setUser(data?.user || null);
    });
    fetchReviews();
  }, [mediaId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    const cleanText = reviewText.trim();
    if (cleanText.length < 10) {
      setFeedback({ type: 'error', text: 'Please write at least 10 characters.' });
      return;
    }
    if (CLIENT_LINK_CHECK.test(cleanText)) {
      setFeedback({
        type: 'error',
        text: 'External URLs, domains, and promotional links are blocked to prevent spam.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { data: sessionData } = await supabaseClient.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (!token) {
        setFeedback({ type: 'error', text: 'Session expired. Please sign in again.' });
        return;
      }

      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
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
        setFeedback({ type: 'success', text: 'Your verified review is live.' });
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
    <section className="rounded-2xl sm:rounded-3xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            User Reviews &amp; Ratings
          </h2>
          <p className="text-xs text-zinc-400 mt-1 pl-4">
            Verified community reviews for {title}
          </p>
        </div>

        {avgUserRating && (
          <div className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300">
            <StarIcon className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {avgUserRating}/10 ({reviews.length}{' '}
              {reviews.length === 1 ? 'review' : 'reviews'})
            </span>
          </div>
        )}
      </div>

      {user ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-white/[0.08] bg-zinc-950/90 p-3.5 sm:p-5 space-y-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                Rate as{' '}
                <span className="text-amber-400">
                  {user.user_metadata?.full_name || user.email?.split('@')[0]}
                </span>
              </span>
              <span className="shrink-0 rounded-md bg-amber-400/15 px-2 py-0.5 text-xs font-extrabold text-amber-400">
                {rating}/10
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:flex sm:items-center sm:gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className={`cursor-pointer h-8 sm:h-8 sm:w-8 rounded-lg text-xs font-extrabold transition-colors ${
                    rating >= num
                      ? 'bg-amber-400 text-zinc-950'
                      : 'border border-white/10 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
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
            placeholder="Share your honest thoughts on the story, acting, direction, or music (no links allowed)..."
            className="w-full rounded-xl border border-white/15 bg-zinc-900 p-3 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
          />

          {feedback.text && (
            <p
              className={`text-xs font-medium ${
                feedback.type === 'error' ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-500">{reviewText.length}/1000</span>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Posting...' : 'Post Review'}
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-white/[0.08] bg-zinc-950/70 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-zinc-300">
            Want to rate <strong className="text-white">{title}</strong> or post a review? Sign in with your account.
          </p>
          <Link
            href="/login"
            className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 transition-colors"
          >
            Sign In to Review
          </Link>
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="text-xs sm:text-sm text-zinc-400">
          No user reviews yet. Be the first verified viewer to share your rating.
        </p>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="rounded-2xl border border-white/[0.08] bg-zinc-950/75 p-3.5 sm:p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/15 text-xs font-extrabold text-amber-400">
                    {rev.user_name?.[0]?.toUpperCase() || 'U'}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs sm:text-sm font-bold text-white">
                        {rev.user_name}
                      </span>
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Verified
                      </span>
                    </div>
                    {rev.created_at && (
                      <p className="text-[10px] text-zinc-500">{formatReviewDate(rev.created_at)}</p>
                    )}
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs font-extrabold text-amber-400">
                  <StarIcon className="h-3 w-3" />
                  <span>{rev.rating}/10</span>
                </span>
              </div>

              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed break-words">
                {rev.review_text}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
