/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  poweredByHeader: false,
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'www.popcornmovieshub.vercel.app',
          },
        ],
        destination: 'https://popcornmovieshub.vercel.app/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
