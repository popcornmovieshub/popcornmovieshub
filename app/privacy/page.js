export const metadata = {
  title: 'Privacy Policy',
  description:
    'Privacy Policy for PopcornMoviesHub explaining data handling, cookies, browser storage, analytics, and third-party advertising disclosures.',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-8 text-zinc-300">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Legal &amp; Policy</p>
        <h1 className="text-3xl font-black text-white sm:text-4xl">Privacy Policy</h1>
        <p className="text-xs text-zinc-400">Last updated: December 2026</p>
      </div>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">1. Overview</h2>
        <p>
          PopcornMoviesHub (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) respects your privacy. You can browse movies, web series, ratings, cast details, and streaming guides across our platform without creating an account.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">2. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong className="text-white">Browser Storage (Watchlist):</strong> Your saved watchlist titles are stored locally in your browser&apos;s <code className="text-amber-300">localStorage</code> and are not uploaded to external servers.
          </li>
          <li>
            <strong className="text-white">Newsletter &amp; Reviews:</strong> If you voluntarily subscribe to our weekly email alerts or submit a public review, we store your submitted email address or review text to deliver that feature.
          </li>
          <li>
            <strong className="text-white">Basic Analytics &amp; Logs:</strong> Standard non-identifying technical metrics (such as page views, device type, and browser version) may be collected to monitor site performance and reliability.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">3. Cookies &amp; Third-Party Advertising</h2>
        <p>
          We may use cookies and third-party advertising partners (such as Google AdSense) to serve relevant advertisements and measure ad performance. Third-party vendors use cookies to serve ads based on a user&apos;s prior visits to this website or other websites on the internet. Users may opt out of personalized advertising by visiting Google Ads Settings.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">4. External Links</h2>
        <p>
          Our pages may link to official streaming platforms, trailers, or reference sources. We are not responsible for the privacy practices or content of external third-party websites.
        </p>
      </section>
    </div>
  );
}
