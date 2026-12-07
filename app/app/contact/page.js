export const metadata = {
  title: 'Contact Us',
  description:
    'Contact PopcornMoviesHub for editorial corrections, metadata updates, copyright inquiries, or general feedback.',
  alternates: {
    canonical: '/contact',
  },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-8 text-zinc-300">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Support &amp; Inquiries</p>
        <h1 className="text-3xl font-black text-white sm:text-4xl">Contact Us</h1>
      </div>

      <section className="space-y-4 text-sm leading-relaxed">
        <p>
          Have a suggestion, metadata correction, OTT platform update, or copyright inquiry? Reach out to our team and we will review your message promptly.
        </p>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 space-y-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">General &amp; Editorial Email</p>
            <p className="text-base font-bold text-amber-400">contact@popcornmovieshub.com</p>
          </div>
          <p className="text-xs text-zinc-400">
            For content or metadata corrections, please include the full page URL in your message so we can verify and update it quickly.
          </p>
        </div>
      </section>
    </div>
  );
}
