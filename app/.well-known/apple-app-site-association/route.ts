// iPhone universal links: which website links open the HoroHouse app (see lib/app-links)
import { appleAppSiteAssociation } from '@/lib/app-links';

export const dynamic = 'force-dynamic';

export function GET() {
  const body = appleAppSiteAssociation();
  if (!body) return new Response('Not configured', { status: 404 });
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
