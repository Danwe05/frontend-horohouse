import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Signing in has nothing to show in search results
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
