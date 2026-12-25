'use client';

// The dashboard's menu, in the app's black-and-grey look. Closes to icons on computers,
// slides in on phones.
import { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail, useSidebar } from '@/components/ui/sidebar';
import { useTeamAccess } from '@/components/admin/AdminShell';
import { useAuth } from '@/contexts/AuthContext';
import { ChatContext } from '@/contexts/ChatContext';
import { useStudentMode } from '@/contexts/StudentModeContext';
import { apiClient } from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { activePath, MENU_BOTTOM, MENU_TEXT, menuFor, plainPath, type MenuItem, type MenuRole, type MenuWord } from './menu';

export function useMenuRole(): MenuRole {
  const { user } = useAuth() as any;
  const { isStudent } = useStudentMode() as any;
  return ['admin', 'agent', 'landlord', 'host'].includes(user?.role) ? user.role : isStudent || user?.role === 'student' ? 'student' : 'regular';
}

export const AppSidebar = () => {
  const path = plainPath(usePathname());
  const { state, isMobile, setOpenMobile } = useSidebar();
  const { user } = useAuth() as any;
  const { isOwner, can } = useTeamAccess();
  const role = useMenuRole();
  const { lang } = useAppText();
  const T = MENU_TEXT[lang];
  const unread = (useContext(ChatContext as any) as any)?.unreadCount ?? 0;
  const [hasLease, setHasLease] = useState(false);
  const small = state === 'collapsed' && !isMobile;
  const uid = user?.id ?? user?._id;

  // Tenants get "Your lease" once a landlord has added one
  useEffect(() => {
    if (!uid || (role !== 'regular' && role !== 'student')) return;
    let live = true;
    apiClient.getMyLeaseInfo().then((r: any) => { if (live) setHasLease(!!r?.leases?.length); }).catch(() => undefined);
    return () => { live = false; };
  }, [uid, role]);

  const groups = useMemo(() => menuFor(role, { hasLease, isOwner, can: (a) => can(a) }), [role, hasLease, isOwner, user?.staffPermissions]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = activePath(path, groups);

  const row = (x: MenuItem) => {
    const on = active === x.path;
    const label = T[x.key as MenuWord];
    const count = x.key === 'messages' ? unread : 0;
    return (
      <Link
        key={x.key} href={x.path} title={small ? label : undefined} aria-label={small ? label : undefined} aria-current={on ? 'page' : undefined}
        onClick={() => { if (isMobile) setOpenMobile(false); }}
        className={cn(
          'relative flex h-10 items-center gap-3 rounded-full text-[14px] transition-colors',
          small ? 'w-10 justify-center' : 'px-3',
          on ? 'bg-ink font-semibold text-white' : 'font-medium text-ink-soft hover:bg-surface-hover hover:text-ink',
        )}
      >
        <x.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={on ? 2.2 : 1.9} />
        {!small && <span className="min-w-0 flex-1 truncate">{label}</span>}
        {count > 0 && (small
          ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive ring-2 ring-white" />
          : <span className={cn('min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5', on ? 'bg-white text-ink' : 'bg-ink text-white')}>{count > 99 ? '99+' : count}</span>)}
      </Link>
    );
  };

  return (
    <Sidebar collapsible="icon" className="border-line bg-white">
      <SidebarHeader className={cn('h-[72px] shrink-0 justify-center', small ? 'items-center p-0' : 'px-5 py-0')}>
        <Link href="/" aria-label={T.toSite}>
          {small
            ? <img src="/logoHoroHouseBleueMobile.png" alt="HoroHouse" className="h-9 w-auto" />
            : <img src="/logoHoroHouseBleueOrdinateur.png" alt="HoroHouse" className="h-9 w-auto max-w-[150px] object-contain" />}
        </Link>
      </SidebarHeader>
      <SidebarContent className="gap-0 overflow-y-auto overflow-x-hidden px-3 pb-6 [scrollbar-width:thin]">
        <nav aria-label={T.menu} className={cn('flex flex-col', small && 'items-center')}>
          {groups.map((g, n) => (
            <div key={g.key || 'main'} className={cn('flex flex-col gap-0.5', n > 0 && (small ? 'mt-3 border-t border-line pt-3' : 'mt-6'))}>
              {!small && g.key && <p className="mb-1 px-3 text-[12px] font-semibold text-ink-muted">{T[g.key as MenuWord]}</p>}
              {g.items.map(row)}
            </div>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className={cn('gap-0.5 border-t border-line p-3', small && 'items-center')}>{MENU_BOTTOM.map(row)}</SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
};
