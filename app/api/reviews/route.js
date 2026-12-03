import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const LINK_SPAM_REGEX =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/|[a-zA-Z0-9-]+\.(com|in|net|org|co|io|xyz|me|info|biz|tv|cc|tk|ml|ga|cf|gq|online|site|store|vip|pro|link|click)\b)/i;

export async function POST(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Please sign in to submit a review.' }, { status: 401 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid session. Please sign in again.' }, { status: 401 });
    }

    const body = await request.json();
    const mediaId = Number(body.media_id);
    const rating = Number(body.rating);
    const reviewText = String(body.review_text || '').trim();

    if (!mediaId || rating < 1 || rating > 10) {
      return NextResponse.json({ error: 'Please select a valid rating between 1 and 10.' }, { status: 400 });
    }

    if (reviewText.length < 10 || reviewText.length > 1000) {
      return NextResponse.json(
        { error: 'Review must be between 10 and 1,000 characters.' },
        { status: 400 }
      );
    }

    if (LINK_SPAM_REGEX.test(reviewText)) {
      return NextResponse.json(
        { error: 'Links, domains, and promotional URLs are strictly blocked in reviews.' },
        { status: 400 }
      );
    }

    const userName =
      user.user_metadata?.full_name || (user.email ? user.email.split('@')[0] : 'Movie Fan');

    const { error: dbError } = await supabase.from('user_reviews').upsert(
      {
        user_id: user.id,
        user_name: userName,
        media_id: mediaId,
        rating,
        review_text: reviewText,
      },
      { onConflict: 'user_id,media_id' }
    );

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to submit review.' }, { status: 500 });
  }
}
