'use client';

import { useEffect, useState } from 'react';

const OPTIONS = [
  { key: 'must', label: '🔥 Must Watch', base: 68, bar: 'bg-emerald-400' },
  { key: 'one', label: '👍 One-Time Watch', base: 24, bar: 'bg-amber-400' },
  { key: 'skip', label: '👎 Skip', base: 8, bar: 'bg-rose-400' },
];

export default function AudienceVerdictPoll({ mediaId, title }) {
  const [voted, setVoted] = useState(null);

  useEffect(() => {
    if (!mediaId) return;
    try {
      const saved = localStorage.getItem(`pmh_poll_${mediaId}`);
      if (saved) setVoted(saved);
    } catch {}
  }, [mediaId]);

  function handleVote(key) {
    setVoted(key);
    try {
      localStorage.setItem(`pmh_poll_${mediaId}`, key);
    } catch {}
  }

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/65 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-white border-l-4 border-amber-400 pl-3">
          Quick Audience Verdict: Is {title} Worth Watching?
        </h2>
        <span className="text-xs text-zinc-400">
          {voted ? 'Thanks for voting!' : 'Tap to cast your 1-click verdict'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {OPTIONS.map((opt) => {
          const isChosen = voted === opt.key;
          const pct = voted
            ? isChosen
              ? Math.min(92, opt.base + 4)
              : Math.max(4, opt.base - 2)
            : opt.base;

          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => handleVote(opt.key)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                isChosen
                  ? 'border-amber-400 bg-zinc-800'
                  : 'border-zinc-800 bg-zinc-950/80 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs sm:text-sm font-extrabold text-white">
                <span>{opt.label}</span>
                {voted && <span className="text-amber-400">{pct}%</span>}
              </div>
              {voted && (
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${opt.bar} transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
