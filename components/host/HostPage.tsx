'use client';

// The public page of a person who lists homes, the same one the app opens for /host/ID:
// who they are, what HoroHouse confirmed about them, their homes and what clients said.
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Share2, Star } from '@/components/icons';
import { toast } from 'sonner';
import { blackBtn, Page, quietBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import PropertyCard from '@/components/property/PropertyCard';
import { memberFor, ReviewCard } from '@/components/property/listing/ListingReviews';
import { LongText, Person } from '@/components/property/listing/parts';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { toCard } from '@/lib/listing-card';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

export interface HostData {
  id: string; name: string; photo?: string; role: string; bio?: string; city?: string; since?: string; languages: string[];
  identity: boolean; email: boolean; phone: boolean; superhost: boolean; badge?: string;
  rating: number; reviewCount: number; homes: any[]; homesTotal: number; reviews: any[];
}

const TEXT = {
  en: { roles: { host: 'Host', landlord: 'Landlord', agent: 'Agent' } as Record<string, string>, elite: 'Elite host', pro: 'Pro host', message: 'Send a message', hello: 'Your message', copied: 'Link copied', more: 'Show more homes', failed: 'That didn’t work. Please try again.', langs: 'Speaks' },
  fr: { roles: { host: 'Hôte', landlord: 'Propriétaire', agent: 'Agent' } as Record<string, string>, elite: 'Hôte Élite', pro: 'Hôte Pro', message: 'Envoyer un message', hello: 'Votre message', copied: 'Lien copié', more: 'Afficher plus de logements', failed: 'Cela n’a pas marché. Réessayez.', langs: 'Parle' },
};
const box = 'w-full resize-none rounded-2xl border border-field p-4 text-[16px] leading-6 text-ink outline-none focus:border-ink focus:ring-1 focus:ring-ink';

export default function HostPage({ host }: { host: HostData }) {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const router = useRouter();
  const { user, isAuthenticated } = useAuth() as any;
  const self = !!user && String(user.id ?? user._id) === host.id;
  const first = host.name.split(' ')[0];
  const [homes, setHomes] = useState(host.homes);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState<'message' | 'review' | null>(null);
  const [text, setText] = useState('');
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const wantsReview = useSearchParams().get('review') === '1';

  useEffect(() => {
    if (!isAuthenticated || self) return;
    let on = true;
    apiClient.request({ method: 'GET', url: `/reviews/agent/${host.id}/can-review` })
      .then((r: any) => { if (on && r?.canReview) { setCanReview(true); if (wantsReview) setSheet('review'); } }).catch(() => undefined);
    return () => { on = false; };
  }, [isAuthenticated, self, host.id, wantsReview]);

  const share = async () => {
    const url = `${window.location.origin}/host/${host.id}`;
    try {
      if (navigator.share) await navigator.share({ title: host.name, url });
      else { await navigator.clipboard.writeText(url); toast.success(T.copied); }
    } catch { /* closed without sharing */ }
  };
  const more = async () => {
    setLoading(true);
    try {
      const r: any = await apiClient.getAgentProperties(host.id, { page: page + 1, limit: 20 });
      const seen = new Set(homes.map((h) => String(h._id ?? h.id)));
      setHomes([...homes, ...(r?.properties ?? r?.data ?? []).filter((h: any) => !seen.has(String(h._id ?? h.id)))]);
      setPage(page + 1);
    } catch { toast.error(T.failed); } finally { setLoading(false); }
  };
  const write = () => {
    if (!isAuthenticated) { router.push(`/${lang}/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`); return; }
    setText(''); setSheet('message');
  };
  const send = async () => {
    setBusy(true);
    try {
      if (sheet === 'message') {
        await apiClient.createConversation({ participantId: host.id, initialMessage: text.trim() });
        router.push(`/${lang}/dashboard/message`);
      } else {
        await apiClient.request({ method: 'POST', url: '/reviews', data: { reviewType: 'agent', agentId: host.id, rating: stars, comment: text.trim() } });
        toast.success(t('agent_review.thanks'));
        setSheet(null); setCanReview(false); setBusy(false);
        router.refresh();
      }
    } catch (e) { toast.error(errorMessage(e, T.failed)); setBusy(false); }
  };

  const member = memberFor(host.since, t);
  const stats: [string, string][] = [
    ...(host.reviewCount ? [[String(host.reviewCount), t('user_profile.reviews_label')], [host.rating.toFixed(1), t('user_profile.rating_label')]] as [string, string][] : []),
    ...(host.homesTotal ? [[String(host.homesTotal), t(host.homesTotal === 1 ? 'user_profile.listing_one' : 'user_profile.listings_label')]] as [string, string][] : []),
  ];
  const confirmed = [host.identity && t('user_profile.identity'), host.email && t('user_profile.email_address'), host.phone && t('user_profile.phone_number')].filter(Boolean) as string[];
  const label = host.superhost ? t('user_profile.superhost') : host.badge === 'elite' ? T.elite : host.badge === 'pro' ? T.pro : T.roles[host.role] ?? '';
  const h2 = 'text-[22px] font-bold tracking-[-0.02em]';

  return (
    <Page>
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
        <aside className="lg:sticky lg:top-[112px] lg:self-start">
          <div className="rounded-[28px] bg-white p-7 shadow-float">
            <div className="flex items-center gap-6">
              <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                <Person name={host.name} photo={host.photo} size={104} verified={host.identity} />
                <h1 className="mt-3 break-words text-[24px] font-bold leading-tight tracking-[-0.02em]">{host.name}</h1>
                {label && <p className="mt-0.5 text-[14px] text-ink-muted">{label}</p>}
              </div>
              {stats.length > 0 && (
                <div className="min-w-[88px] divide-y divide-line">
                  {stats.map(([v, l]) => <div key={l} className="py-2.5"><p className="text-[20px] font-bold">{v}</p><p className="text-[12px] font-medium text-ink-muted">{l}</p></div>)}
                </div>
              )}
            </div>
          </div>
          {confirmed.length > 0 && (
            <div className="mt-6 px-1">
              <h2 className="mb-3 text-[16px] font-bold">{t('user_profile.confirmed_details')}</h2>
              <ul className="space-y-2.5">{confirmed.map((c) => <li key={c} className="flex items-center gap-3 text-[15px]"><Check className="h-5 w-5" strokeWidth={2} />{c}</li>)}</ul>
            </div>
          )}
          <div className="mt-6 flex gap-2.5">
            {!self && <button type="button" onClick={write} className={cn(blackBtn, 'flex-1')}>{T.message}</button>}
            <button type="button" onClick={() => void share()} aria-label={t('user_profile.share')} title={t('user_profile.share')} className={cn(quietBtn, 'w-12 px-0')}><Share2 className="h-5 w-5" /></button>
          </div>
        </aside>

        <div className="min-w-0 divide-y divide-line [&>section]:py-9 [&>section:first-child]:pt-0">
          <section>
            <h2 className={h2}>{t('user_profile.about_title', { name: first })}</h2>
            <div className="mt-4 space-y-2 text-[15px] text-ink-muted">
              {[host.city, member, host.languages.length ? `${T.langs} : ${host.languages.join(', ')}`.replace(' :', lang === 'fr' ? '\u00a0:' : ':') : ''].filter(Boolean).map((x) => <p key={x}>{x}</p>)}
            </div>
            {host.bio && <div className="mt-4"><LongText text={host.bio} title={host.name} more={t('property_details.show_more')} /></div>}
          </section>

          <section>
            <h2 className={h2}>{t('user_profile.listings_section', { name: first })}</h2>
            {homes.length ? (
              <div className="mt-5 grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5">{homes.map((p) => <PropertyCard key={String(p._id ?? p.id)} card={toCard(p)} />)}</div>
            ) : <p className="mt-3 text-[15px] text-ink-muted">{t('user_profile.no_listings')}</p>}
            {homes.length < host.homesTotal && homes.length >= 20 && <button type="button" disabled={loading} onClick={() => void more()} className={cn(quietBtn, 'mt-7')}>{loading && <Loader className="text-current" />}{T.more}</button>}
          </section>

          {(host.reviews.length > 0 || canReview) && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className={h2}>{host.reviewCount ? t('agent_review.client_reviews', { count: host.reviewCount }) : t('agent_review.client_reviews_none')}</h2>
                {canReview && <button type="button" onClick={() => { setText(''); setStars(0); setSheet('review'); }} className={quietBtn}>{t('agent_review.write', { name: first })}</button>}
              </div>
              <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2">{host.reviews.map((r) => <ReviewCard key={r._id} r={r} />)}</div>
            </section>
          )}
        </div>
      </div>

      <Sheet open={!!sheet} onClose={() => { if (!busy) setSheet(null); }} title={sheet === 'review' ? t('agent_review.title', { name: first }) : T.message}
        footer={<button type="button" disabled={busy || (sheet === 'review' ? !stars || text.trim().length < 10 : !text.trim())} onClick={() => void send()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{sheet === 'review' ? t('agent_review.submit') : T.message}</button>}>
        {sheet === 'review' && (
          <div role="radiogroup" aria-label={t('agent_review.rating')} className="mb-5 flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} / 5`} onClick={() => setStars(n)} className="p-1 transition-transform active:scale-90">
                <Star className={cn('h-9 w-9', n <= stars ? 'fill-[#FFC107] text-[#FFC107]' : 'fill-line text-line')} />
              </button>
            ))}
          </div>
        )}
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={5} className={box}
          aria-label={sheet === 'review' ? t('agent_review.comment') : T.hello} placeholder={sheet === 'review' ? t('agent_review.comment_placeholder') : T.hello} />
        {sheet === 'review' && <p className="mt-2 text-[13px] text-ink-muted">{t('agent_review.hint')}</p>}
      </Sheet>
    </Page>
  );
}
