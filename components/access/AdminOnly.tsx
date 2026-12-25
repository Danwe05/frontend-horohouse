// Second lock behind the middleware, on the server: an admin page is only built for someone the
// API confirms may open it. If the middleware was skipped, x-pathname is missing or invented, so
// without a known admin page in it the answer is "page not found".
import type { ReactNode } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { canOpen, isAdminPage } from '@/lib/access';
import { tokenFrom, whoIs } from '@/lib/session-check';

export async function AdminOnly({ children }: { children: ReactNode }) {
  const path = (await headers()).get('x-pathname') ?? '';
  if (!isAdminPage(path) || !canOpen(path, await whoIs(tokenFrom(await cookies())))) notFound();
  return <>{children}</>;
}
