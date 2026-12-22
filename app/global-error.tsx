'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

// Last resort: an error in the site's own layout (above every page). Without this file the
// visitor got the browser's blank error page. It must draw its own <html> and <body>.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', background: '#ffffff' }}>
        <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ maxWidth: 420, textAlign: 'center' }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, color: '#222222', margin: '0 0 8px' }}>Something went wrong</h1>
            <p style={{ fontSize: 15, color: '#717171', lineHeight: 1.6, margin: '0 0 24px' }}>
              HoroHouse couldn&apos;t load. Please try again. / HoroHouse n&apos;a pas pu se charger. Réessayez.
            </p>
            <button
              onClick={reset}
              style={{ background: '#155dfc', color: '#fff', border: 0, borderRadius: 12, padding: '14px 32px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
            >
              Try again / Réessayer
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
