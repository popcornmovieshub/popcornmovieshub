export const metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for PopcornMoviesHub regarding cookies, Google AdSense advertising, analytics, and user account data.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/privacy-policy' },
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-extrabold text-white">Privacy Policy</h1>
      <p className="text-xs text-zinc-400">Last Updated: December 2026</p>
      <p className="leading-relaxed">
        At <strong>PopcornMoviesHub</strong> (https://popcornmovieshub.vercel.app), the privacy of our visitors is of utmost importance. This Privacy Policy document outlines the types of information collected and recorded by PopcornMoviesHub and how we use it.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">1. Account &amp; Newsletter Information</h2>
      <p className="leading-relaxed">
        When you create an account to use our Watchlist, Watched tracker, or Review features, we securely store your email address and display name via Supabase Authentication. If you subscribe to our newsletter, your email is used solely to send weekly entertainment updates, and you may request removal at any time.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">2. Cookies &amp; Google AdSense</h2>
      <p className="leading-relaxed">
        PopcornMoviesHub uses cookies to maintain user login sessions and improve site performance. Third-party vendors, including Google, use cookies (such as the DoubleClick DART cookie) to serve ads based on a user&apos;s prior visits to our website or other websites on the internet. Users may opt out of personalized advertising by visiting Google Ads Settings.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">3. Third-Party Embeds &amp; APIs</h2>
      <p className="leading-relaxed">
        Our pages embed official trailers via YouTube and display cinema metadata from TMDB and OMDb. Interacting with embedded YouTube players is governed by Google&apos;s Privacy Policy.
      </p>
    </div>
  );
}
