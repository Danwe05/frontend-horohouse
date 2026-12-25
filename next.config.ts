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

  // Local relay to a remote server. The live API only accepts browser calls from www.horohouse.com,
  // so a site on localhost gets no data from it. With API_PROXY_TARGET set (in .env.local only),
  // the local site calls itself at /api/v1 and Next passes each call on: same site, no blocking.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET?.replace(/\/$/, '')
    if (!target) return []
    const origin = target.replace(/\/api\/v\d+$/, '')
    return [
      { source: '/api/v1/:path*', destination: `${target}/:path*` },
      // Live notifications fall back to plain requests through the same relay
      { source: '/socket.io/:path*', destination: `${origin}/socket.io/:path*` },
    ]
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
      // In the app they open the listing or host; here, the same page. The app's other
      // addresses are in lib/app-paths.ts (read by the middleware).
      { source: '/property/:id', destination: '/properties/:id', permanent: false },
      { source: '/:locale(en|fr|ar)/property/:id', destination: '/:locale/properties/:id', permanent: false },
      // Pages merged into one (old links keep working)
      { source: '/:locale(en|fr|ar)/dashboard/lease', destination: '/:locale/dashboard/leases', permanent: true },
      { source: '/:locale(en|fr|ar)/contact', destination: '/:locale/support', permanent: true },
      { source: '/contact', destination: '/support', permanent: true },
      { source: '/dashboard/lease', destination: '/dashboard/leases', permanent: true },
      { source: '/:locale(en|fr|ar)/properties/viewed-properties', destination: '/:locale/viewed-properties', permanent: true },
      { source: '/properties/viewed-properties', destination: '/viewed-properties', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/helpSupport', destination: '/:locale/dashboard/support', permanent: true },
      { source: '/dashboard/helpSupport', destination: '/dashboard/support', permanent: true },
      { source: '/:locale(en|fr|ar)/ml', destination: '/:locale/dashboard/admin/health', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/admin/ml', destination: '/:locale/dashboard/admin/health', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/admin/system-settings', destination: '/:locale/dashboard', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/admin/reports/:id', destination: '/:locale/dashboard/admin/reports', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/account', destination: '/:locale/account', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/agent', destination: '/:locale/agents', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/billing', destination: '/:locale/account/payments', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/favorite', destination: '/:locale/wishlists/saved', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/pricing', destination: '/:locale/dashboard/host-tools?tab=price', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/promotions', destination: '/:locale/dashboard/boosts', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/recent', destination: '/:locale/viewed-properties', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/referrals', destination: '/:locale/dashboard', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/transactions', destination: '/:locale/account/payments', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/wallet', destination: '/:locale/dashboard/earnings', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/host/blocked-dates', destination: '/:locale/dashboard/host/calendar', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/bookings', destination: '/:locale/dashboard/host/bookings', permanent: true },
      { source: '/:locale(en|fr|ar)/properties/new', destination: '/:locale/dashboard/propertyForm', permanent: true },
      { source: '/:locale(en|fr|ar)/properties/compare', destination: '/:locale/properties', permanent: true },
      { source: '/:locale(en|fr|ar)/searchAI', destination: '/:locale/properties', permanent: true },
      { source: '/:locale(en|fr|ar)/recommendations', destination: '/:locale/properties', permanent: true },
      { source: '/:locale(en|fr|ar)/insights/category/:slug', destination: '/:locale/insights?category=:slug', permanent: true },
      { source: '/:locale(en|fr|ar)/community/:rest*', destination: '/:locale/insights', permanent: true },
      // The old settings page and its tabs
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'profile' }], destination: '/:locale/account/personal-info', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'security' }], destination: '/:locale/account/security', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'notifications' }], destination: '/:locale/account/notifications', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'privacy' }], destination: '/:locale/account/privacy', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'identity' }], destination: '/:locale/account/identity', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'payment-numbers' }], destination: '/:locale/account/payments', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'payments' }], destination: '/:locale/account/payments', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'preferences' }], destination: '/:locale/account/preferences', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'account' }], destination: '/:locale/account/close', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', has: [{ type: 'query', key: 'tab', value: 'student-id' }], destination: '/:locale/account/student', permanent: true },
      { source: '/:locale(en|fr|ar)/dashboard/settings', destination: '/:locale/account', permanent: true },
    ]
  },

  productionBrowserSourceMaps: false,

  // Lint runs on its own (npm run lint); a warning in old code must not block a deploy
  eslint: { ignoreDuringBuilds: true },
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