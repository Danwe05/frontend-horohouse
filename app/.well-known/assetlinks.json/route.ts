// Android app links: lets the HoroHouse app open this website's links (see lib/app-links)
import { assetLinks } from '@/lib/app-links';

export const dynamic = 'force-dynamic';

export function GET() {
  const body = assetLinks();
  if (!body) return new Response('Not configured', { status: 404 });
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
