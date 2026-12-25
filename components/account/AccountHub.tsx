'use client';

// /account: the app's Profile tab. A card with the person and their numbers, what is left to finish,
// two picture cards, then everything else grouped.
import { Loader } from '@/components/brand/Loader';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, X } from '@/components/icons';
import { toast } from 'sonner';
import LanguageCurrencyModal from '@/components/layout/LanguageCurrencyModal';
import { ArtIcon, type IconName } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { Person } from '@/components/property/listing/parts';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { authService } from '@/lib/auth';
import { errorMessage } from '@/lib/stay';
import { wishlistsApi } from '@/lib/wishlists';
import { isEarner, isRealPhone, useMe } from './me';
import { mayStudy, SECTIONS } from './sections';
import { Confirm, field, blackBtn, LinkItem, List, LoginFirst, Page, Skeleton, useSignedIn } from './ui';

const MORE = {
  en: { title: 'Profile', loginTitle: 'Log in to see your profile', loginSub: 'Your trips, saved homes and settings are kept in your account.', dashboard: 'Dashboard', dashboardSub: 'Listings, bookings and earnings', messages: 'Messages', messagesSub: 'Your conversations', cookies: 'Cookies' },
  fr: { title: 'Profil', loginTitle: 'Connectez-vous pour voir votre profil', loginSub: 'Vos voyages, vos favoris et vos réglages sont gardés dans votre compte.', dashboard: 'Tableau de bord', dashboardSub: 'Annonces, réservations et revenus', messages: 'Messages', messagesSub: 'Vos conversations', cookies: 'Cookies' },
};
const HIDE_CODE = 'hh_referral_hidden';

export default function AccountHub() {
  const { t, lang } = useAppText();
  const { language, currency } = useLanguage() as any;
  const M = MORE[lang];
  const router = useRouter();
  const { logout } = useAuth();
  const { ready, user } = useSignedIn();
  const { me } = useMe();
  const go = (p: string) => `/${language}${p}`;

  const [identity, setIdentity] = useState<string | null>(null);
  const [numbers, setNumbers] = useState<{ trips?: number; saved?: number; orders?: number }>({});
  const [askCode, setAskCode] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [mailing, setMailing] = useState(false);
  const uid = user?.id ?? user?._id;
  const p = me ?? user;
  const role: string = p?.role ?? '';
  const earner = isEarner(role);
  const student = role === 'student';

  useEffect(() => {
    if (!uid) return;
    let on = true;
    const get = (url: string) => apiClient.request({ method: 'GET', url }) as Promise<any>;
    get('/trust/me/identity').then((r) => on && setIdentity((r?.data ?? r)?.status ?? null)).catch(() => undefined);
    apiClient.getMyBookings({ limit: 1 }).then((r: any) => on && setNumbers((n) => ({ ...n, trips: Number(r?.total ?? r?.bookings?.length ?? 0) }))).catch(() => undefined);
    wishlistsApi.mine().then((l) => on && Array.isArray(l) && setNumbers((n) => ({ ...n, saved: l.reduce((s, x) => s + (x.count || 0), 0) }))).catch(() => undefined);
    get('/essentials/orders').then((r) => { const l = r?.data ?? r; if (on && Array.isArray(l)) setNumbers((n) => ({ ...n, orders: l.length })); }).catch(() => undefined);
    let hidden = false;
    try { hidden = localStorage.getItem(HIDE_CODE) === '1'; } catch { /* private window */ }
    if (!hidden) get('/student-profiles/referral/me').then((r) => { const x = r?.data ?? r; if (on && x && !x.code) setAskCode(true); }).catch(() => undefined);
    return () => { on = false; };
  }, [uid]);

  const steps = useMemo(() => {
    if (!me) return [];
    return [
      { key: 'photo', done: !!me.profilePicture, text: t('profile.step_photo'), href: '/account/personal-info' },
      { key: 'phone', done: isRealPhone(me.phoneNumber), text: t('profile.step_phone'), href: '/account/personal-info' },
      { key: 'email', done: !!me.email && !!me.emailVerified, text: me.email ? t('profile.step_email_send') : t('profile.step_email_add'), href: me.email ? null : '/account/personal-info' },
      { key: 'id', done: identity === 'verified' || identity === 'pending', text: t('profile.step_identity'), href: '/account/identity' },
    ];
  }, [me, identity, t]);
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);

  const sendEmail = async () => {
    setMailing(true);
    try { await apiClient.resendEmailVerification(); toast.success(t('profile.email_link_sent')); } catch (e) { toast.error(errorMessage(e, t('settings.sec_error_generic'))); } finally { setMailing(false); }
  };
  const hideCode = () => { setAskCode(false); try { localStorage.setItem(HIDE_CODE, '1'); } catch { /* private window */ } };
  const leave = async () => { try { await logout(); } finally { router.push(go('/auth/login')); } };

  if (!ready) return <Page><Skeleton rows={3} height={150} /></Page>;
  if (!user) return <Page><LoginFirst art="idcard" title={M.loginTitle} sub={M.loginSub} /></Page>;

  const since = me?.createdAt ? new Date(me.createdAt) : null;
  const years = since ? Math.floor((Date.now() - since.getTime()) / 31_557_600_000) : 0;
  const stats: [string, string][] = [
    ...(numbers.trips != null ? [[String(numbers.trips), t('profile.stat_trips')] as [string, string]] : []),
    ...(numbers.saved != null ? [[String(numbers.saved), t('profile.stat_saved')] as [string, string]] : []),
    ...(numbers.orders ? [[String(numbers.orders), t('profile.stat_orders')] as [string, string]] : []),
    ...(years >= 1 ? [[String(years), years === 1 ? t('profile.year_on') : t('profile.years_on')] as [string, string]] : []),
  ].slice(0, 3);
  const roleName = { agent: t('profile.role_agent'), host: t('profile.role_host'), landlord: t('profile.role_landlord'), student: t('profile.role_student'), admin: t('profile.role_admin') }[role] ?? t('profile.role_user');
  const firstName = String(p?.name ?? '').trim().split(/\s+/)[0] || p?.email || '';

  const cards: { art: IconName; text: string; href: string }[] = role === 'host'
    ? [{ art: 'calendar', text: t('profile.tile_bookings'), href: '/dashboard/host/bookings' }, { art: 'coins', text: t('profile.tile_earnings'), href: '/dashboard/earnings' }]
    : earner
      ? [{ art: 'house', text: t('profile.stat_listings'), href: '/dashboard/property' }, { art: 'clipboard', text: t('profile.stat_leases'), href: '/dashboard/leases' }]
      : [{ art: 'suitcase', text: t('profile.past_trips'), href: '/trips' }, { art: 'heart', text: t('profile.saved_homes'), href: '/wishlists' }];

  const promo = earner || role === 'admin' ? null
    : student ? { art: 'shop' as IconName, title: t('profile.promo_shop'), sub: t('profile.promo_shop_sub'), href: '/essentials/partner' }
      : { art: 'cap' as IconName, title: t('profile.promo_student'), sub: t('profile.promo_student_sub'), href: '/students' };

  return (
    <Page>
      <h1 className="mb-7 text-[32px] font-bold tracking-[-0.03em] md:text-[38px]">{M.title}</h1>
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-8 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-5 lg:sticky lg:top-[108px]">
          <Link href={go('/account/personal-info')} className="flex items-center gap-6 rounded-[32px] bg-white p-7 shadow-card transition-shadow hover:shadow-float">
            <span className="flex min-w-0 flex-1 flex-col items-center text-center">
              <Person name={firstName} photo={p?.profilePicture} size={104} verified={identity === 'verified'} />
              <span className="mt-3 block max-w-full truncate text-[26px] font-bold leading-tight tracking-[-0.02em]">{firstName}</span>
              <span className="mt-0.5 text-[14px] text-ink-muted">{roleName}</span>
            </span>
            {stats.length > 0 && (
              <span className="block min-w-[104px] divide-y divide-line">
                {stats.map(([n, label]) => <span key={label} className="block py-3 first:pt-0 last:pb-0"><b className="block text-[22px] font-bold leading-tight">{n}</b><span className="text-[12px] font-medium text-ink-muted">{label}</span></span>)}
              </span>
            )}
          </Link>

          {next && (
            <div className="rounded-[28px] border border-line p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[17px] font-bold">{t('profile.finish_title')}</p>
                <p className="text-[13px] font-medium text-ink-muted">{t('profile.steps_done', { done, total: steps.length })}</p>
              </div>
              <div className="mt-3 flex gap-1.5" aria-hidden>{steps.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i < done ? 'bg-ink' : 'bg-line'}`} />)}</div>
              {next.href
                ? <Link href={go(next.href)} className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-alt px-4 py-3.5 text-[15px] font-semibold hover:bg-surface-hover">{next.text}<ArrowRight className="h-4 w-4 shrink-0" /></Link>
                : <button type="button" onClick={() => void sendEmail()} disabled={mailing} className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-surface-alt px-4 py-3.5 text-left text-[15px] font-semibold hover:bg-surface-hover">{next.text}{mailing ? <Loader className="text-current" /> : <ArrowRight className="h-4 w-4 shrink-0" />}</button>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {cards.map((c) => (
              <Link key={c.href} href={go(c.href)} className="flex flex-col items-center rounded-[28px] bg-white px-4 pb-5 pt-6 text-center shadow-card transition-shadow hover:shadow-float">
                <ArtIcon name={c.art} size={92} /><span className="mt-3 text-[15px] font-semibold">{c.text}</span>
              </Link>
            ))}
          </div>

          {promo && (
            <Link href={go(promo.href)} className="flex items-center gap-4 rounded-[28px] bg-white p-5 shadow-card transition-shadow hover:shadow-float">
              <ArtIcon name={promo.art} size={72} />
              <span><span className="block text-[16px] font-bold">{promo.title}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{promo.sub}</span></span>
            </Link>
          )}

          {askCode && !earner && role !== 'admin' && (
            <div className="relative flex items-center gap-4 rounded-[28px] bg-surface-alt p-5 pr-12">
              <ArtIcon name="gift" size={56} />
              <button type="button" onClick={() => setCodeOpen(true)} className="text-left"><span className="block text-[16px] font-bold">{t('referral.title')}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted underline underline-offset-2">{t('referral.apply')}</span></button>
              <button type="button" onClick={hideCode} aria-label={t('profile.not_now')} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full hover:bg-line"><X className="h-4 w-4" /></button>
            </div>
          )}
        </div>

        <div className="min-w-0">
          {(earner || role === 'admin') && <List><LinkItem art="chart" title={M.dashboard} sub={M.dashboardSub} href={go('/dashboard')} /></List>}
          <List title={t('profile.section_activity')}>
            <LinkItem art="suitcase" title={t('trips.title')} href={go('/trips')} />
            <LinkItem art="chat" title={M.messages} sub={M.messagesSub} href={go('/dashboard/message')} />
            <LinkItem art="heart" title={t('favorites.title')} href={go('/wishlists')} />
            <LinkItem art="calendar" title={t('viewings.mine_title')} href={go('/dashboard/appointments?mine=1')} />
            <LinkItem art="balloons" title={t('hall_book.mine_title')} href={go('/hall-bookings')} />
            <LinkItem art="clipboard" title={t('leases.menu')} href={go('/dashboard/leases')} />
            <LinkItem art="box" title={t('essentials.my_orders')} href={go('/essentials/orders')} />
            <LinkItem art="clock" title={t('nav.recently_viewed')} href={go('/viewed-properties')} />
          </List>
          <List title={t('profile.section_settings')}>
            {SECTIONS.filter((s) => s.key !== 'student' || mayStudy(role)).map((s) => <LinkItem key={s.key} art={s.art} title={s[lang][0]} sub={s[lang][1]} href={go(`/account/${s.key}`)} />)}
            <LinkItem art="globe" title={t('settings.language_currency')} value={`${language === 'ar' ? 'العربية' : lang === 'fr' ? 'Français' : 'English'} · ${currency}`} onClick={() => setLangOpen(true)} />
          </List>
          <List title={t('profile.section_resources')}>
            <LinkItem art="headset" title={t('profile.help_center')} href={go('/support')} />
            <LinkItem art="mail" title={t('profile.contact_support')} href={go('/support#contact')} />
            <LinkItem art="clipboard" title={t('profile.terms_of_service')} href={go('/terms')} />
            <LinkItem art="lock" title={t('profile.privacy_policy')} href={go('/privacy')} />
          </List>
          <button type="button" onClick={() => setLeaving(true)} className="mt-8 h-[52px] w-full rounded-full border border-line-strong text-[16px] font-semibold transition-colors hover:bg-surface-alt">{t('profile.logout')}</button>
        </div>
      </div>

      <LanguageCurrencyModal isOpen={langOpen} onClose={() => setLangOpen(false)} />
      <Confirm open={leaving} onClose={() => setLeaving(false)} title={t('profile.logout_confirm_title')} body={t('profile.logout_confirm_msg')} yes={t('profile.logout')} onYes={leave} />
      <CodeSheet open={codeOpen} onClose={() => setCodeOpen(false)} onDone={() => setAskCode(false)} />
    </Page>
  );
}

function CodeSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useAppText();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true); setBad('');
    try { await authService.useReferral(code.trim()); toast.success(t('referral.done_title')); onDone(); onClose(); }
    catch (err) { setBad(errorMessage(err, t('referral.failed'))); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('referral.title')}>
      <form onSubmit={send}>
        <p className="text-[15px] leading-6 text-ink-muted">{t('referral.sub')}</p>
        <input aria-label={t('referral.title')} value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setBad(''); }} maxLength={20} autoComplete="off" aria-invalid={!!bad} className={`${field} mt-5`} />
        {bad && <p role="alert" className="mt-2 text-[14px] text-destructive">{bad}</p>}
        <button disabled={busy || !code.trim()} className={`${blackBtn} mt-5 w-full`}>{busy ? <Loader className="text-current" /> : <Check className="h-4 w-4" />}{t('referral.apply')}</button>
      </form>
    </Sheet>
  );
}
