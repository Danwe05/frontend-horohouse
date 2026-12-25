'use client';

// Frame of every dashboard page: menu, top bar, title, content.
import { useEffect, useRef, type ReactNode } from 'react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { NavDash } from './NavDash';
import { AppSidebar } from './Sidebar';

export function DashPage({ title, sub, actions, children, narrow }: { title?: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode; narrow?: boolean }) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-white">
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <NavDash />
          <main className={cn('mx-auto w-full px-5 pb-24 pt-8 text-ink sm:px-8', narrow ? 'max-w-[860px]' : 'max-w-[1240px]')}>
            {title && (
              <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <div className="min-w-0">
                  <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{title}</h1>
                  {sub && <p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{sub}</p>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
              </div>
            )}
            {children}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

/** Round choices that filter a list, like the app's */
export function Chips<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { key: T; label: string; count?: number }[] }) {
  // On a phone, slide the row so the chosen one is in view
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current; const on = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    const a = el.getBoundingClientRect(); const b = on.getBoundingClientRect();
    el.scrollBy({ left: b.left - a.left - (a.width - b.width) / 2, behavior: 'smooth' });
  }, [value]);
  return (
    <div ref={row} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="tablist">
      {items.map((x) => (
        <button key={x.key} type="button" role="tab" aria-selected={value === x.key} onClick={() => onChange(x.key)}
          className={cn('h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition-colors', value === x.key ? 'bg-ink text-white' : 'bg-surface-hover text-ink hover:bg-line')}>
          {x.label}{x.count !== undefined && ` (${x.count})`}
        </button>
      ))}
    </div>
  );
}
