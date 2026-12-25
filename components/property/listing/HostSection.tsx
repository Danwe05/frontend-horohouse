'use client';

import { Loader } from '@/components/brand/Loader';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clock, Languages, MessageSquare, Star } from '@/components/icons';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { primaryBtn, softBtn } from '@/components/reserve/StayPickers';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppText, type AppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { LongText, Person, Section } from './parts';

export interface Host {
  id: string; name: string; photo?: string; role: 'owner' | 'agent'; verified: boolean; since?: string;
  reviews: number; rating: number; bio?: string; languages: string[]; superhost: boolean; responseRate?: number; responseMinutes?: number;
}

/** The person behind the listing. The listing only gives their name and photo; hosts also have a
 *  public profile with their figures. Nothing is shown that the server didn't send. */
export function useHost(p: any): Host | null {
  const raw = [p?.ownerId, p?.agentId].find((x) => x && typeof x === 'object' && (x._id || x.id));
  const role = raw && raw === p?.agentId ? 'agent' : 'owner';
  const id = raw ? String(raw._id ?? raw.id) : '';
  const [more, setMore] = useState<any>(null);
  useEffect(() => {
    if (!id) return;
    let on = true;
    apiClient.request({ method: 'GET', url: `/users/${role === 'agent' ? 'agents' : 'hosts'}/${id}` }).then((r: any) => { if (on) setMore(r); }).catch(() => undefined);
    return () => { on = false; };
  }, [id, role]);
  if (!raw) return null;
  const hp = more?.hostProfile ?? {};
  return {
    id, role, name: raw.name || more?.name || '', photo: raw.profilePicture ?? more?.profilePicture,
    verified: !!(raw.isVerified || more?.isVerified || hp.verificationStatus === 'verified'), since: more?.createdAt ?? raw.createdAt,
    reviews: Number(more?.reviewCount) || 0, rating: Number(more?.averageRating) || 0, bio: hp.bio || more?.bio || undefined,
    languages: Array.isArray(more?.languages) ? more.languages.filter((x: unknown) => typeof x === 'string') : [],
    superhost: !!hp.isSuperhost, responseRate: Number(hp.responseRate) || undefined, responseMinutes: Number(hp.responseTimeMinutes) || undefined,
  };
}

const monthsSince = (iso?: string) => { const x = Date.parse(iso ?? ''); return Number.isNaN(x) ? 0 : Math.floor((Date.now() - x) / (30.44 * 86_400_000)); };
export function hostSince(h: Host, t: AppText): string {
  const m = monthsSince(h.since);
  return m < 1 ? '' : m < 12 ? t('property_details.months_on_hh', { count: m }) : t('property_details.years_on_hh', { count: Math.floor(m / 12) });
}

export default function HostSection({ host, property }: { host: Host; property: any }) {
  const { t } = useAppText();
  const { language } = useLanguage();
  const { user, isAuthenticated } = useAuth() as any;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const self = !!user && String(user.id ?? user._id) === host.id;
  const name = host.name || t('property_details.host_fallback');
  const m = monthsSince(host.since);
  const stats: [string, string][] = [
    ...(host.reviews ? [[String(host.reviews), t('property_details.reviews_word', { count: host.reviews })] as [string, string]] : []),
    ...(host.rating ? [[host.rating.toFixed(1), t('property_details.rating_word')] as [string, string]] : []),
    ...(m >= 12 ? [[String(Math.floor(m / 12)), t('property_details.years_hosting', { count: Math.floor(m / 12) })] as [string, string]] : m >= 1 ? [[String(m), t('property_details.months_hosting', { count: m })] as [string, string]] : []),
  ];
  const mins = host.responseMinutes;
  const details = [
    host.responseRate && { icon: MessageSquare, text: t('property_details.response_rate', { rate: Math.round(host.responseRate) }) },
    mins && { icon: Clock, text: t(`property_details.responds_${mins <= 60 ? 'hour' : mins <= 360 ? 'hours' : mins <= 1440 ? 'day' : 'days'}`) },
    host.languages.length > 0 && { icon: Languages, text: host.languages.join(', ') },
  ].filter(Boolean) as { icon: typeof Clock; text: string }[];

  const start = () => {
    if (!isAuthenticated) { router.push(`/${language}/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`); return; }
    setOpen(true);
  };
  const send = async () => {
    setBusy(true);
    try {
      await apiClient.createConversation({ participantId: host.id, propertyId: String(property._id), initialMessage: text.trim() });
      router.push(`/${language}/dashboard/message`);
    } catch (e) { toast.error(errorMessage(e, t('property_details.conversation_error'))); setBusy(false); }
  };

  return (
    <Section id="host" title={t('property_details.meet_your_host')}>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(260px,340px)_1fr]">
        <div className="self-start rounded-[28px] bg-white p-7 shadow-[0_8px_28px_rgba(0,0,0,0.10)]">
          <div className="flex items-center gap-6">
            <div className="flex flex-1 flex-col items-center text-center">
              <Person name={name} photo={host.photo} size={96} verified={host.verified} />
              <p className="mt-3 text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">{name}</p>
              <p className="mt-0.5 text-[14px] text-ink-muted">{host.superhost ? 'Superhost' : host.role === 'agent' ? 'Agent' : t('property_details.owner_role')}</p>
            </div>
            {stats.length > 0 && (
              <div className="min-w-[96px] divide-y divide-line">
                {stats.map(([v, l]) => <div key={l} className="py-2.5"><p className="flex items-center gap-1 text-[20px] font-bold text-ink">{v}{l === t('property_details.rating_word') && <Star className="h-3.5 w-3.5 fill-[#FFC107] text-[#FFC107]" />}</p><p className="text-[12px] font-medium text-ink-muted">{l}</p></div>)}
              </div>
            )}
          </div>
        </div>
        <div>
          {host.bio && <div className="mb-6"><LongText text={host.bio} title={name} more={t('property_details.show_more')} /></div>}
          {details.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-3 text-[17px] font-semibold text-ink">{t('property_details.host_details')}</h3>
              <div className="space-y-3">{details.map((d) => <p key={d.text} className="flex items-center gap-3 text-[15px] text-ink"><d.icon className="h-5 w-5" strokeWidth={1.6} />{d.text}</p>)}</div>
            </div>
          )}
          {!self && <button type="button" onClick={start} className={`${softBtn} sm:!w-auto`}>{t('property_details.message_host')}</button>}
          {host.id && <Link href={`/${language}/host/${host.id}`} className="mt-4 block text-[15px] font-semibold text-ink underline underline-offset-4">{t('property_details.view_profile').replace(/\s*→\s*$/, '')}</Link>}
          <div className="mt-6 flex items-center gap-4 border-t border-line pt-6">
            <ArtIcon name="shield" size={40} /><p className="text-[13px] leading-5 text-ink-muted">{t('property_details.protect_payment')}</p>
          </div>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('property_details.message_host')}
        footer={<button type="button" disabled={!text.trim() || busy} onClick={() => void send()} className={primaryBtn}>{busy && <Loader className="text-current" />}{t('property_details.message_host')}</button>}>
        <div className="mb-4 flex items-center gap-3"><Person name={name} photo={host.photo} size={48} /><p className="text-[16px] font-semibold text-ink">{name}</p></div>
        <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={5} aria-label={t('property_details.message_host')} className="w-full resize-none rounded-2xl border border-field p-4 text-[16px] leading-6 text-ink outline-none focus:border-ink focus:ring-1 focus:ring-ink" />
      </Sheet>
    </Section>
  );
}
