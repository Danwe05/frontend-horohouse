// One address for the QR code: a phone goes to its own store, a computer to the footer's app links.
import { NextResponse, type NextRequest } from 'next/server';
import { deviceOf, STORES } from '@/lib/get-app';

export async function GET(req: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const device = deviceOf(req.headers.get('user-agent') ?? '');
  const res = device ? NextResponse.redirect(STORES[device]) : new NextResponse(null, { status: 307, headers: { Location: `/${locale}#get-app` } });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
