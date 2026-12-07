export const metadata = {
  title: 'Terms of Use',
  description: 'Terms and conditions for accessing and using PopcornMoviesHub.',
  alternates: {
    canonical: '/terms',
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-8 text-zinc-300">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Terms</p>
        <h1 className="text-3xl font-black text-white sm:text-4xl">Terms of Use</h1>
        <p className="text-xs text-zinc-400">Last updated: December 2026</p>
      </div>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">1. Acceptance of Terms</h2>
        <p>
          By accessing and using PopcornMoviesHub, you agree to use the website solely for personal, non-commercial informational purposes in accordance with these Terms of Use.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">2. User Reviews &amp; Submissions</h2>
        <p>
          When submitting ratings or reviews, you agree not to post unlawful, abusive, defamatory, or spam content. We reserve the right to moderate or remove user-submitted content at any time.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">3. Limitation of Liability</h2>
        <p>
          All content on PopcornMoviesHub is provided &ldquo;as is&rdquo; without warranties of any kind. We are not liable for any inaccuracies in third-party metadata, release schedules, or streaming platform availability.
        </p>
      </section>
    </div>
  );
}
