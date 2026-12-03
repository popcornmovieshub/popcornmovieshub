export const metadata = {
  title: 'Contact Us',
  description: 'Contact the PopcornMoviesHub team for general feedback, advertising inquiries, data corrections, or DMCA requests.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/contact' },
  robots: { index: true, follow: true },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-extrabold text-white">Contact Us</h1>
      <p className="leading-relaxed">
        Have a question, feedback, partnership inquiry, or copyright notice? We would love to hear from you.
      </p>
      <div className="grid gap-6 sm:grid-cols-2 pt-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-2">
          <h2 className="text-lg font-bold text-white">General &amp; Editorial Inquiries</h2>
          <p className="text-sm text-zinc-400">
            For feedback, missing movie suggestions, or data updates:
          </p>
          <p className="text-sm font-semibold text-amber-400">support@popcornmovieshub.com</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-2">
          <h2 className="text-lg font-bold text-white">Copyright / DMCA &amp; Advertising</h2>
          <p className="text-sm text-zinc-400">
            For legal notices, takedown requests, or sponsorship inquiries:
          </p>
          <p className="text-sm font-semibold text-amber-400">legal@popcornmovieshub.com</p>
        </div>
      </div>
      <p className="text-xs text-zinc-500 pt-4">
        Response Time: Our team typically responds to all inquiries within 24–48 business hours.
      </p>
    </div>
  );
}
