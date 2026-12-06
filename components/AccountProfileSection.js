'use client';

import { useEffect, useState } from 'react';
import { supabaseClient } from '../lib/supabaseClient';

export default function AccountProfileSection() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Login / Sign-up form state
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [favoriteIndustry, setFavoriteIndustry] = useState('all');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  async function loadUserProfile(currentUser) {
    if (!currentUser) {
      setProfileName('');
      setUsername('');
      setBio('');
      setFavoriteIndustry('all');
      setNewsletterSubscribed(false);
      return;
    }

    const fallbackName =
      currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || '';

    const { data } = await supabaseClient
      .from('profiles')
      .select('full_name, username, bio, favorite_industry, newsletter_subscribed')
      .eq('id', currentUser.id)
      .maybeSingle();

    setProfileName(data?.full_name || fallbackName);
    setUsername(data?.username || '');
    setBio(data?.bio || '');
    setFavoriteIndustry(data?.favorite_industry || 'all');
    setNewsletterSubscribed(Boolean(data?.newsletter_subscribed));
  }

  useEffect(() => {
    let active = true;

    supabaseClient.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      const u = data?.user || null;
      setUser(u);
      if (u) await loadUserProfile(u);
      setAuthLoading(false);
    });

    const { data: listener } = supabaseClient.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      const u = session?.user || null;
      setUser(u);
      if (u) {
        await loadUserProfile(u);
      } else {
        await loadUserProfile(null);
      }
      setAuthLoading(false);
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    setSubmittingAuth(true);

    try {
      const cleanEmail = email.trim();
      if (mode === 'signin') {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setStatusMsg({ type: 'error', text: error.message });
          return;
        }
        if (data?.user) {
          await supabaseClient.from('profiles').upsert(
            {
              id: data.user.id,
              email: data.user.email,
              full_name:
                data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || '',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          );
          await loadUserProfile(data.user);
          setStatusMsg({ type: 'success', text: 'Signed in successfully.' });
        }
      } else {
        const { data, error } = await supabaseClient.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: fullNameInput.trim() || cleanEmail.split('@')[0] },
          },
        });
        if (error) {
          setStatusMsg({ type: 'error', text: error.message });
          return;
        }
        if (data?.user) {
          await supabaseClient.from('profiles').upsert(
            {
              id: data.user.id,
              email: cleanEmail,
              full_name: fullNameInput.trim() || cleanEmail.split('@')[0],
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          );
        }
        if (data?.session) {
          await loadUserProfile(data.user);
          setStatusMsg({ type: 'success', text: 'Account created and signed in.' });
        } else {
          setStatusMsg({
            type: 'success',
            text: 'Account created. If email confirmation is enabled in Supabase, verify your inbox or turn Confirm email OFF in Supabase Auth settings.',
          });
        }
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Authentication failed. Please try again.' });
    } finally {
      setSubmittingAuth(false);
    }
  }

  async function handleSignOut() {
    setStatusMsg({ type: '', text: '' });
    await supabaseClient.auth.signOut();
    setUser(null);
    setPassword('');
    setStatusMsg({ type: 'success', text: 'Signed out.' });
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!user) return;
    setStatusMsg({ type: '', text: '' });
    setSavingProfile(true);

    try {
      const cleanName = profileName.trim() || user.email?.split('@')[0] || 'Member';
      const cleanUsername = username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '');

      const { error } = await supabaseClient.from('profiles').upsert(
        {
          id: user.id,
          email: user.email,
          full_name: cleanName,
          username: cleanUsername || null,
          bio: bio.trim(),
          favorite_industry: favoriteIndustry,
          newsletter_subscribed: newsletterSubscribed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) {
        setStatusMsg({ type: 'error', text: error.message });
        return;
      }

      await supabaseClient.auth.updateUser({
        data: { full_name: cleanName },
      });

      const { data: sessionData } = await supabaseClient.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (user.email) {
        await fetch('/api/newsletter', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            email: user.email,
            source: 'profile_settings',
            subscribed: newsletterSubscribed,
          }),
        });
      }

      setStatusMsg({
        type: 'success',
        text: 'Profile and newsletter preferences saved to your account.',
      });
    } catch {
      setStatusMsg({ type: 'error', text: 'Could not save profile right now.' });
    } finally {
      setSavingProfile(false);
    }
  }

  if (authLoading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 text-xs text-zinc-400">
        Loading account session...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {statusMsg.text && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
            statusMsg.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {!user ? (
        <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-zinc-900/70 p-6 space-y-5">
          <div className="flex items-center gap-2 rounded-xl bg-zinc-950 p-1 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setStatusMsg({ type: '', text: '' });
              }}
              className={`cursor-pointer flex-1 rounded-lg py-2 text-xs font-extrabold transition-colors ${
                mode === 'signin' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-300'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setStatusMsg({ type: '', text: '' });
              }}
              className={`cursor-pointer flex-1 rounded-lg py-2 text-xs font-extrabold transition-colors ${
                mode === 'signup' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-300'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">Email / User ID</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingAuth}
              className="cursor-pointer w-full rounded-xl bg-amber-400 py-2.5 text-xs sm:text-sm font-extrabold text-zinc-950 hover:bg-amber-300 disabled:opacity-50 transition-colors"
            >
              {submittingAuth
                ? mode === 'signin'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : mode === 'signin'
                ? 'Sign In'
                : 'Sign Up'}
            </button>
          </form>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <h2 className="text-xl font-extrabold text-white">Account Profile &amp; Preferences</h2>
              <p className="text-xs text-zinc-400 mt-1">Signed in as {user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-extrabold text-rose-300 hover:bg-rose-500/20 transition-colors"
            >
              Sign Out
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Display Name</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. akash_cinema"
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                Preferred Cinema Hub
              </label>
              <select
                value={favoriteIndustry}
                onChange={(e) => setFavoriteIndustry(e.target.value)}
                className="w-full sm:w-64 rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="all">All Industries</option>
                <option value="bollywood">Bollywood</option>
                <option value="hollywood">Hollywood</option>
                <option value="south">South Indian Cinema</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">Bio</label>
              <textarea
                rows={3}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Favorite genres, directors, or series..."
                className="w-full rounded-xl border border-white/15 bg-zinc-950 p-3.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-zinc-950/70 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={newsletterSubscribed}
                onChange={(e) => setNewsletterSubscribed(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span className="text-xs sm:text-sm text-zinc-200">
                Receive weekly movie, OTT series, and release updates via newsletter
              </span>
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="cursor-pointer rounded-xl bg-amber-400 px-6 py-2.5 text-xs sm:text-sm font-extrabold text-zinc-950 hover:bg-amber-300 disabled:opacity-50 transition-colors"
              >
                {savingProfile ? 'Saving...' : 'Save Profile & Preferences'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
