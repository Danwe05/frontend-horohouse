'use client';

// The dashboard's top bar: menu, search, create a listing, language, notifications, profile.
import { Loader } from '@/components/brand/Loader';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Globe, Menu, PanelLeft, Plus, Search } from '@/components/icons';
import { toast } from 'sonner';
import { blackBtn } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import LanguageCurrencyModal from '@/components/layout/LanguageCurrencyModal';
import NotificationDropdown from '@/components/notifications/NotificationDropdown';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { MENU_TEXT, type MenuWord } from './menu';

const ROLES: { key: string; art: ArtName }[] = [
  { key: 'registered_user', art: 'suitcase' }, { key: 'host', art: 'house' }, { key: 'landlord', art: 'key' }, { key: 'agent', art: 'briefcase' },
];
const item = 'cursor-pointer rounded-xl px-4 py-3 text-[15px] text-ink focus:bg-surface-hover';
const round = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-hover';

export const NavDash = () => {
  const { user, logout, refreshAuth } = useAuth() as any;
  const { lang } = useAppText();
  const T = MENU_TEXT[lang];
  const router = useRouter();
  const { toggleSidebar } = useSidebar();
  const [query, setQuery] = useState('');
  const [langOpen, setLangOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const role: string = user?.role === 'guest' || !user?.role ? 'registered_user' : user.role;
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lists = ['agent', 'landlord', 'host', 'admin'].includes(role);
  const name: string = user?.name ?? '';
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) router.push(`/dashboard/search?q=${encodeURIComponent(query.trim())}`);
  };
  const change = async () => {
    if (!picked || picked === role) return;
    setBusy(true);
    try {
      await apiClient.setRole(picked);
      if (refreshAuth) await refreshAuth(); else window.location.reload();
      setRoleOpen(false); toast.success(T.switched);
      router.push('/dashboard');
    } catch { toast.error(T.switchFailed); } finally { setBusy(false); }
  };

  return (
    <header className="sticky top-0 z-40 flex h-[72px] shrink-0 items-center gap-2 border-b border-line bg-white/95 px-4 backdrop-blur-md sm:px-6">
      <button type="button" onClick={toggleSidebar} aria-label={T.menu} className={cn(round, '-ml-2')}>
        <Menu className="h-5 w-5 md:hidden" /><PanelLeft className="hidden h-5 w-5 md:block" strokeWidth={1.75} />
      </button>
      <form onSubmit={search} role="search" className="relative hidden w-full max-w-[380px] md:block">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          value={query} onChange={(e) => setQuery(e.target.value)} placeholder={T.search} aria-label={T.search}
          className="h-10 w-full rounded-full border border-transparent bg-surface-hover pl-11 pr-4 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-ink focus:bg-white"
        />
      </form>

      <div className="ml-auto flex items-center gap-1">
        <Link href="/dashboard/search" aria-label={T.search} className={cn(round, 'md:hidden')}><Search className="h-5 w-5" strokeWidth={1.75} /></Link>
        {lists && (
          <Link href="/dashboard/propertyForm" className="mr-1 hidden h-10 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 text-[14px] font-semibold text-white transition-colors hover:bg-black sm:inline-flex">
            <Plus className="h-4 w-4" strokeWidth={2.5} />{T.add}
          </Link>
        )}
        <button type="button" onClick={() => setLangOpen(true)} aria-label={T.language} className={cn(round, 'max-sm:hidden')}><Globe className="h-[18px] w-[18px]" strokeWidth={1.75} /></button>
        <NotificationDropdown />
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={T.profile} className="ml-1 rounded-full outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-ink">
              <Avatar className="h-10 w-10 bg-ink">
                {user.profilePicture && <AvatarImage src={user.profilePicture} alt="" className="object-cover" />}
                <AvatarFallback className="bg-ink text-[15px] font-semibold text-white">{(name || user.email || '?').charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={10} className="w-[270px] rounded-2xl border-line p-2">
              <div className="px-4 py-3">
                <p className="truncate text-[15px] font-semibold text-ink">{name}</p>
                <p className="mt-0.5 truncate text-[13px] text-ink-muted">{T[`r_${role}` as MenuWord] ?? ''}</p>
              </div>
              <DropdownMenuSeparator className="mx-2 bg-line" />
              {lists && <DropdownMenuItem onClick={() => router.push('/dashboard/propertyForm')} className={cn(item, 'sm:hidden')}>{T.add}</DropdownMenuItem>}
              <DropdownMenuItem onClick={() => router.push('/account')} className={item}>{T.account}</DropdownMenuItem>
              {role !== 'admin' && role !== 'student' && <DropdownMenuItem onClick={() => { setPicked(role); setRoleOpen(true); }} className={item}>{T.switchRole}</DropdownMenuItem>}
              <DropdownMenuItem onClick={() => setLangOpen(true)} className={cn(item, 'sm:hidden')}>{T.language}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/')} className={item}>{T.toSite}</DropdownMenuItem>
              <DropdownMenuSeparator className="mx-2 bg-line" />
              <DropdownMenuItem onClick={() => { void logout(); }} className={item}>{T.logout}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <Sheet
        open={roleOpen} onClose={() => { if (!busy) setRoleOpen(false); }} title={T.roleTitle}
        footer={<button type="button" disabled={busy || !picked || picked === role} onClick={() => void change()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{T.switch}</button>}
      >
        <p className="text-[15px] leading-6 text-ink-muted">{T.roleSub}</p>
        <div className="mt-5 space-y-3" role="radiogroup" aria-label={T.roleTitle}>
          {ROLES.map((r) => {
            const on = picked === r.key;
            return (
              <button key={r.key} type="button" role="radio" aria-checked={on} onClick={() => setPicked(r.key)}
                className={cn('flex w-full items-center gap-4 rounded-[20px] border p-4 text-left transition-colors', on ? 'border-ink bg-surface-alt ring-1 ring-ink' : 'border-line hover:border-line-strong')}>
                <ArtIcon name={r.art} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold text-ink">{T[`r_${r.key}` as MenuWord]}</span>
                  <span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{T[`r_${r.key}_sub` as MenuWord]}</span>
                </span>
                {on && <Check className="h-5 w-5 shrink-0 text-ink" />}
              </button>
            );
          })}
        </div>
      </Sheet>
      <LanguageCurrencyModal isOpen={langOpen} onClose={() => setLangOpen(false)} />
    </header>
  );
};
