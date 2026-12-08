import type { NextConfig } from 'next';

/**
 * Security headers (Phase 8): the API is hardened by helmet; these cover
 * the pages Next serves. CSP is applied only in production — the dev
 * server's HMR/eval tooling would fight it — and keeps 'unsafe-inline'
 * for scripts because Next inlines its flight payload (a nonce setup via
 * middleware is the upgrade path if stricter CSP is ever needed).
 */
const apiOrigin = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const isProduction = process.env.NODE_ENV === 'production';

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} ws:`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join(';');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Compile workspace packages written in TypeScript.
  transpilePackages: ['@recruit/shared-types'],
  images: {
    remotePatterns: [
      // Resume/company images may be hosted on Cloudinary (Phase 4+).
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Browsers ignore HSTS over plain http, so this is safe to
          // always send and takes effect once served over https.
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          ...(isProduction ? [{ key: 'Content-Security-Policy', value: csp }] : []),
        ],
      },
    ];
  },
};

export default nextConfig;
