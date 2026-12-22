import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs/config"

const nextConfig: NextConfig = {
  images: {
    // ✅ remotePatterns only — domains[] is deprecated
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
      { protocol: 'https', hostname: 'unsplash.com', pathname: '/**' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com', pathname: '/**' },
      { protocol: 'https', hostname: 'res.cloudinary.com', pathname: '/**' },
      { protocol: 'https', hostname: 'via.placeholder.com', pathname: '/**' },
      // Local images only while developing: in production this let outsiders make the
      // image optimiser fetch from services on the server's own machine
      ...(process.env.NODE_ENV === 'production' ? [] : [{ protocol: 'http' as const, hostname: 'localhost', pathname: '/**' }]),
    ],
  },

  // ✅ Security + canonical headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },

  // ✅ Redirect non-www to www (important for canonical)
  async redirects() {
    return [
      {
        // Named, so the destination keeps the page (an unnamed "(.*)" sent every deep link home).
        // Not /.well-known/: phones read the app-link files on this address itself, and
        // iPhones never follow a redirect for them.
        source: '/:path((?!\\.well-known/).*)',
        has: [{ type: 'host', value: 'horohouse.com' }],
        destination: 'https://www.horohouse.com/:path',
        permanent: true,
      },
      // Links the app shares and the QR codes on listings: /property/ID and /host/ID.
      // In the app they open the listing or host; on the web, the listing page.
      { source: '/property/:id', destination: '/properties/:id', permanent: false },
      { source: '/:locale(en|fr|ar)/property/:id', destination: '/:locale/properties/:id', permanent: false },
      // The website has no host page yet (/agents/ID shows agents only): home, not a dead end
      { source: '/host/:id', destination: '/', permanent: false },
      { source: '/:locale(en|fr|ar)/host/:id', destination: '/:locale', permanent: false },
    ]
  },

  productionBrowserSourceMaps: false,
}

// Sentry: uploads source maps only when SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are
// set at build time (then deletes them from the public files); otherwise it changes nothing.
const hasSentryUpload = !!(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT)

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !hasSentryUpload, deleteSourcemapsAfterUpload: true },
})