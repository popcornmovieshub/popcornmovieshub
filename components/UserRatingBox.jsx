'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

function getDeviceHash() {
  if (typeof window === 'undefined') return 'server';
  let id = localStorage.getItem('pmh_device_id');
  if (!id) {
    id = 'pmh_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('pmh_device_id', id);
  }
  return id;
}

export default function UserRatingBox({ mediaId, initialAvg = 0, initialCount = 0 }) {
  const [selected, setSelected] = useState(0);
  const [avg, setAvg] = useState(Number(initialAvg) || 0);
  const [count, setCount] = useState(Number(initialCount) || 0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const deviceHash = getDeviceHash();
    supabase
      .from('user_ratings')
      .select('rating')
      .eq('media_id', mediaId)
      .eq('device_hash', deviceHash)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.rating) setSelected(data.rating);
      });
  }, [mediaId]);

  async function handleRate(score) {
    setSaving(true);
    setMessage('');
    const deviceHash = getDeviceHash();

    const { error } = await supabase.from('user_ratings').upsert(
      {
        media_id: mediaId,
        device_hash: deviceHash,
        rating: score,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'media_id,device_hash' }
    );

    if (!error) {
      setSelected(score);
      const { data: updated } = await supabase
        .from('media_items')
        .select('site_rating_avg, site_rating_count')
        .eq('id', mediaId)
        .single();

      if (updated) {
        setAvg(Number(updated.site_rating_avg) || score);
        setCount(Number(updated.site_rating_count) || 1);
      }
      setMessage(`You rated ${score}/10!`);
    } else {
      setMessage('Could not save rating. Try again.');
    }
    setSaving(false);
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">Rate This Title</h3>
          <p className="text-xs text-zinc-400">
            PopcornMoviesHub Audience Score:{' '}
            <span className="font-semibold text-amber-400">
              {count > 0 ? `${avg}/10 (${count} votes)` : 'Be the first to rate!'}
            </span>
          </p>
        </div>
        {message && <span className="text-xs font-medium text-emerald-400">{message}</span>}
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
          <button
            key={num}
            type="button"
            disabled={saving}
            onClick={() => handleRate(num)}
            className={`h-9 w-9 rounded-lg text-xs font-bold transition-all ${
              selected === num
                ? 'bg-amber-500 text-black scale-105 shadow'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
            }`}
          >
            {num}
          </button>
        ))}
      </div>
    </div>
  );
}
