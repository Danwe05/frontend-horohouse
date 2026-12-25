import type { ReactNode } from 'react';
import { AdminOnly } from '@/components/access/AdminOnly';

export default function Layout({ children }: { children: ReactNode }) {
  return <AdminOnly>{children}</AdminOnly>;
}
