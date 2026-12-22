// Every page lives under app/[locale], so there is no root layout. Next still needs a
// top-level "not found" page for URLs outside a locale, and it must render <html> itself.
export default function RootNotFound() {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', margin: 0, color: '#222' }}>
        <main style={{ textAlign: 'center', padding: 24 }}>
          <h1 style={{ fontSize: 28, marginBottom: 8 }}>Page not found</h1>
          <p style={{ color: '#6a6a6a', marginBottom: 24 }}>Page introuvable</p>
          <a href="/en" style={{ color: '#155dfc', fontWeight: 600 }}>Go to HoroHouse</a>
        </main>
      </body>
    </html>
  );
}
