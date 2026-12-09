'use client';

import { useState, useEffect, useCallback } from 'react';

export default function AgentCommandDashboard() {
  const [adminKey, setAdminKey] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [bannerMsg, setBannerMsg] = useState('');
  const [activeTab, setActiveTab] = useState('queue');
  const [csvText, setCsvText] = useState('');

  const fetchDashboard = useCallback(async (keyToUse) => {
    setLoading(true);
    try {
      const res = await fetch('/api/agent/dashboard', {
        headers: { 'x-admin-key': keyToUse },
      });
      if (!res.ok) {
        setUnlocked(false);
        setBannerMsg('Invalid Admin Secret Key');
        setLoading(false);
        return;
      }
      const json = await res.json();
      setData(json);
      setUnlocked(true);
      localStorage.setItem('pmh_admin_key', keyToUse);
    } catch {
      setBannerMsg('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('pmh_admin_key');
    if (saved) {
      setAdminKey(saved);
      fetchDashboard(saved);
    }
  }, [fetchDashboard]);

  const triggerAction = async (action, payload = {}) => {
    setBusyAction(action);
    setBannerMsg('');
    try {
      const res = await fetch('/api/agent/dashboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerMsg(json.error || 'Action failed');
      } else {
        setBannerMsg(`Success: ${JSON.stringify(json.result || 'Updated')}`);
        if (action === 'upload_csv_or_text') setCsvText('');
        await fetchDashboard(adminKey);
      }
    } catch {
      setBannerMsg('Network error while executing action');
    } finally {
      setBusyAction('');
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvText(String(ev.target?.result || ''));
    };
    reader.readAsText(file);
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
          <span className="inline-block bg-yellow-400 text-zinc-950 text-xs font-extrabold px-2.5 py-1 rounded uppercase tracking-wider mb-3">
            PopcornMoviesHub Admin
          </span>
          <h1 className="text-2xl font-bold mb-2">SEO & Stories Agent</h1>
          <p className="text-sm text-zinc-400 mb-5">
            Apna <code className="text-yellow-400">ADMIN_SECRET</code> enter karein.
          </p>
          {bannerMsg && <p className="text-sm text-red-400 mb-3">{bannerMsg}</p>}
          <input
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="Enter Admin Key..."
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-4 py-2.5 text-sm mb-4 focus:outline-none focus:border-yellow-400"
          />
          <button
            onClick={() => fetchDashboard(adminKey)}
            disabled={loading}
            className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-bold py-2.5 rounded-lg text-sm transition"
          >
            {loading ? 'Checking...' : 'Open Agent Dashboard'}
          </button>
        </div>
      </div>
    );
  }

  const totalQueued =
    (data?.queuedStories?.length || 0) +
    (data?.queuedCelebs?.length || 0) +
    (data?.queuedTitles?.length || 0);

  const totalNoindex =
    (data?.queuedStories?.length || 0) + (data?.queuedCelebs?.length || 0);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-800 pb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-yellow-400">
                Autonomous SEO & Web Stories Agent
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold">Agent Command Center</h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => triggerAction('sync_live_trends')}
              disabled={!!busyAction}
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg transition"
            >
              {busyAction === 'sync_live_trends'
                ? 'Analyzing IN + US Trends...'
                : '1. Fetch Live IN (80%) + US (20%) Trends'}
            </button>
            <button
              onClick={() => triggerAction('run_drip_now')}
              disabled={!!busyAction}
              className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-xs font-extrabold px-4 py-2.5 rounded-lg transition"
            >
              {busyAction === 'run_drip_now'
                ? 'Publishing 1 Slot...'
                : '2. Run 1 Hourly Drip Slot Now'}
            </button>
          </div>
        </div>

        {bannerMsg && (
          <div className="bg-zinc-900 border border-yellow-400/40 text-yellow-300 text-xs font-mono p-3 rounded-lg break-all">
            {bannerMsg}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-xs text-zinc-400 uppercase font-semibold">Today Published Stories</p>
            <p className="text-2xl font-extrabold text-yellow-400 mt-1">
              {data?.todayQuota?.storiesPublished} / {data?.todayQuota?.storiesLimit}
            </p>
            <p className="text-xs text-zinc-500 mt-1">1 Story / hour drip pace</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-xs text-zinc-400 uppercase font-semibold">Today Published Celebs</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">
              {data?.todayQuota?.celebsPublished} / {data?.todayQuota?.celebsLimit}
            </p>
            <p className="text-xs text-zinc-500 mt-1">Auto-switched to index, follow</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-xs text-zinc-400 uppercase font-semibold">In Queue (Waiting)</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totalQueued}</p>
            <p className="text-xs text-zinc-500 mt-1">
              {data?.queuedStories?.length} Stories • {data?.queuedCelebs?.length} Celebs
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-xs text-zinc-400 uppercase font-semibold">Noindex Protected URLs</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-1">{totalNoindex}</p>
            <p className="text-xs text-zinc-500 mt-1">Hidden from sitemap until drip</p>
          </div>
        </div>

        {/* Google Trends CSV / Keyword Intake Box */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold">Optional: Upload Trends CSV or Paste Keywords</h2>
              <p className="text-xs text-zinc-400">
                Agent khud bhi live trends uthata hai, aur aap yahan se custom topics bhi queue mein daal sakte hain.
              </p>
            </div>
            <label className="cursor-pointer bg-zinc-800 hover:bg-zinc-700 text-xs font-bold px-3.5 py-2 rounded-lg border border-zinc-700 self-start">
              Choose CSV File
              <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
          <textarea
            rows={3}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Custom keywords paste karein (e.g. Devara Part 1, Allu Arjun, Panchayat Season 4)..."
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-yellow-400 mb-3"
          />
          <button
            onClick={() => triggerAction('upload_csv_or_text', { rawText: csvText })}
            disabled={!csvText.trim() || !!busyAction}
            className="bg-yellow-400 disabled:opacity-40 hover:bg-yellow-300 text-zinc-950 font-extrabold text-xs px-5 py-2.5 rounded-lg transition"
          >
            {busyAction === 'upload_csv_or_text' ? 'Analyzing & Queueing...' : 'Analyze & Add to Drip Queue'}
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
          {[
            { id: 'queue', label: `1. Queue (${totalQueued})` },
            {
              id: 'published',
              label: `2. Published & In Sitemap (${
                (data?.publishedStories?.length || 0) + (data?.publishedCelebs?.length || 0)
              })`,
            },
            { id: 'noindex', label: `3. Noindex Watchlist (${totalNoindex})` },
            { id: 'logs', label: `4. Live Agent Logs (${data?.logs?.length || 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                activeTab === tab.id
                  ? 'bg-yellow-400 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: QUEUE */}
        {activeTab === 'queue' && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">Upcoming Web Stories Queue (Hourly Drip Order)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 uppercase">
                  <tr>
                    <th className="p-3">Title</th>
                    <th className="p-3">Industry</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Why Trending (Agent Analysis)</th>
                    <th className="p-3">Robots Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {(data?.queuedStories || []).map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-800/40">
                      <td className="p-3 font-bold text-white">{s.title}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 text-yellow-400 font-semibold">
                          {s.industry}
                        </span>
                      </td>
                      <td className="p-3 uppercase text-zinc-400">{s.entity_type}</td>
                      <td className="p-3 text-zinc-300 max-w-md">{s.trend_reason}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono">
                          {s.robots_directive}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(data?.queuedStories || []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-zinc-500">
                        Queue abhi khali hai — upar se "Fetch Live IN (80%) + US (20%) Trends" dabayein.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: PUBLISHED & SITEMAP */}
        {activeTab === 'published' && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">Live Published URLs & Sitemap Inclusion Status</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 uppercase">
                  <tr>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Industry</th>
                    <th className="p-3">Live URL</th>
                    <th className="p-3">Robots Meta</th>
                    <th className="p-3">Sitemap</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {(data?.publishedStories || []).map((s) => (
                    <tr key={`st-${s.id}`} className="hover:bg-zinc-800/40">
                      <td className="p-3 font-bold text-white">{s.title} (Story)</td>
                      <td className="p-3 text-yellow-400">{s.industry}</td>
                      <td className="p-3">
                        <a
                          href={`/web-stories/${s.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-400 underline"
                        >
                          /web-stories/{s.slug}
                        </a>
                      </td>
                      <td className="p-3 text-emerald-400 font-mono">{s.robots_directive}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                          {s.in_sitemap ? 'In sitemap-stories.xml ✓' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(data?.publishedCelebs || []).map((c) => (
                    <tr key={`cb-${c.id}`} className="hover:bg-zinc-800/40">
                      <td className="p-3 font-bold text-white">{c.name} (Celeb)</td>
                      <td className="p-3 text-yellow-400">{c.industry}</td>
                      <td className="p-3">
                        <a
                          href={`/person/${c.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-400 underline"
                        >
                          /person/{c.slug}
                        </a>
                      </td>
                      <td className="p-3 text-emerald-400 font-mono">{c.robots_directive}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                          {c.in_sitemap ? 'In sitemap-celebs ✓' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: NOINDEX WATCHLIST */}
        {activeTab === 'noindex' && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">
                Pages Currently Protected With <code className="text-amber-400">noindex, follow</code>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Jab tak inka daily drip slot nahi aata, yeh Google index aur sitemap se bahar rahenge.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 uppercase">
                  <tr>
                    <th className="p-3">Celebrity Name</th>
                    <th className="p-3">Industry</th>
                    <th className="p-3">URL</th>
                    <th className="p-3">Current Tag</th>
                    <th className="p-3">Manual Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {(data?.queuedCelebs || []).map((c) => (
                    <tr key={c.id} className="hover:bg-zinc-800/40">
                      <td className="p-3 font-bold text-white">{c.name}</td>
                      <td className="p-3 text-zinc-300">{c.industry}</td>
                      <td className="p-3 font-mono text-zinc-400">/person/{c.slug}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono">
                          {c.robots_directive}
                        </span>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => triggerAction('force_publish_celeb', { id: c.id })}
                          disabled={!!busyAction}
                          className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold px-3 py-1 rounded transition"
                        >
                          Remove Noindex & Publish Now
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(data?.queuedCelebs || []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-zinc-500">
                        Abhi koi pending noindex celebrity queue mein nahi hai.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE AGENT LOGS */}
        {activeTab === 'logs' && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">Real-Time Agent Decision & Update Logs</h3>
            </div>
            <div className="divide-y divide-zinc-800 max-h-[520px] overflow-y-auto">
              {(data?.logs || []).map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 text-xs flex flex-col md:flex-row md:items-center justify-between gap-2"
                >
                  <div>
                    <span className="inline-block font-mono font-bold text-yellow-400 mr-2">
                      [{log.action_type}]
                    </span>
                    <span className="font-bold text-white mr-2">{log.entity_title}</span>
                    <span className="text-zinc-400">{log.details}</span>
                  </div>
                  <span className="text-zinc-500 font-mono whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
