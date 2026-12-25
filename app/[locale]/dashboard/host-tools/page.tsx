'use client';

// Messages to guests, promo codes, co-hosts, check-in guide and price tips, as in the app's host menu.
import React from 'react';
import { useSearchParams } from 'next/navigation';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/dashboard/Sidebar';
import { NavDash } from '@/components/dashboard/NavDash';
import HostTools from '@/components/host/HostTools';

function Tools() {
  const tab = useSearchParams().get('tab');
  const initial = tab === 'messages' || tab === 'cohosts' || tab === 'guide' || tab === 'price' ? tab : 'promo';
  return <HostTools initialTab={initial} />;
}

export default function HostToolsPage() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-white">
        <AppSidebar />
        <SidebarInset className="bg-white">
          <NavDash />
          <React.Suspense fallback={null}>
            <Tools />
          </React.Suspense>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
