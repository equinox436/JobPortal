import type { NextConfig } from 'next';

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
};

export default nextConfig;
