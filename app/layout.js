import Script from 'next/script';
import './globals.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const SITE_URL = 'https://popcornmovieshub.vercel.app';
const GTM_ID = 'GTM-NSXB9LPJ';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#09090b',
};

export const metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: './',
  },
  verification: {
    google: 'jNLvXY1ZzFSHOCnmXGwm2iJhChEmSWYw6Sb-n8OuETM',
  },
  title: {
    default: 'PopcornMoviesHub — Bollywood, Hollywood & South Movies, Web Series & OTT Guide',
    template: '%s | PopcornMoviesHub',
  },
  description:
    'Discover latest Bollywood, Hollywood, and South Indian movies, web series, verified ratings, cast profiles, trailers, and OTT streaming guides.',
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: 'website',
    siteName: 'PopcornMoviesHub',
    url: SITE_URL,
  },
};

const globalJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'PopcornMoviesHub',
      description:
        'Bollywood, Hollywood, South Indian movies, web series, cast profiles, and OTT streaming guide.',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'PopcornMoviesHub',
      url: SITE_URL,
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark overflow-x-hidden">
      <head>
        <link rel="preconnect" href="https://image.tmdb.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://image.tmdb.org" />
        <link rel="preconnect" href="https://www.googletagmanager.com" />
      </head>
      <body className="min-h-screen w-full overflow-x-hidden bg-zinc-950 text-zinc-100 antialiased selection:bg-amber-400 selection:text-zinc-950 flex flex-col">
        <Script id="gtm-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
            function gtag(){window.dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>
        <Script
          id="gtm-script"
          src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
          strategy="afterInteractive"
        />
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(globalJsonLd) }}
        />
        <Navbar />
        <main className="flex-1 w-full overflow-x-hidden">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
