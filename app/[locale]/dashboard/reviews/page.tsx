'use client';

// Hosts: what guests wrote about their places, with one public reply each, as in the app.
// Everyone: the reviews they wrote.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Star } from '@/components/icons';
import { toast } from 'sonner';
import { blackBtn, Empty, field, LoginFirst, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { isEarner } from '@/components/account/me';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { Face } from '@/components/dashboard/home/parts';
import { confirmAction } from '@/components/feedback/confirm';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

type Tab = 'received' | 'written';
const PARTS = [['cleanliness', 'host_reviews.cleanliness'], ['accuracy', 'host_reviews.accuracy'], ['checkIn', 'host_reviews.check_in'], ['communication', 'host_reviews.communication'], ['location', 'host_reviews.location'], ['value', 'host_reviews.value']] as const;
const TEXT = {
  en: { received: 'From guests', written: 'Written by you', none: 'You haven’t written a review yet', noneSub: 'After a stay, you can review it from your trip.', trips: 'See your trips', del: 'Delete', ask: 'Delete this review?', askSub: 'It disappears for everyone and can’t be brought back.', deleted: 'Review deleted', failed: 'That didn’t work. Try again.', wait: 'Not published yet', more: 'Show more' },
  fr: { received: 'Des voyageurs', written: 'Écrits par vous', none: 'Vous n’avez pas encore écrit de commentaire', noneSub: 'Après un séjour, vous pouvez le commenter depuis votre voyage.', trips: 'Voir vos voyages', del: 'Supprimer', ask: 'Supprimer ce commentaire ?', askSub: 'Il disparaît pour tout le monde, sans retour possible.', deleted: 'Commentaire supprimé', failed: 'Cela n’a pas marché. Réessayez.', wait: 'Pas encore publié', more: 'Afficher plus' },
};
const unwrap = (r: any) => r?.data ?? r;

export default function ReviewsPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const only = useSearchParams()?.get('propertyId') ?? '';
  const earner = isEarner(user?.role);
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab: Tab = earner ? picked ?? 'received' : 'written';
  const [data, setData] = useState<any>(null);
  const [rows, setRows] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [reply, setReply] = useState<{ to: any; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (page: number) => unwrap(await apiClient.request(tab === 'received'
    ? { method: 'GET', url: '/reviews/host/me', params: { page, limit: 20, ...(/^[a-f0-9]{24}$/i.test(only) && { propertyId: only }) } }
    : { method: 'GET', url: '/reviews/my-reviews', params: { page, limit: 20 } })), [tab, only]);
  const start = useCallback(() => {
    let on = true;
    setRows(null); setFailed(false);
    load(1).then((r) => { if (on) { setData(r); setRows(r?.reviews ?? []); } }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [load]);
  const signedIn = !!user;
  useEffect(() => (signedIn ? start() : undefined), [signedIn, start]);

  const next = async () => {
    setMore(true);
    try { const r = await load((data?.page ?? 1) + 1); setData(r); setRows((l) => [...(l ?? []), ...(r?.reviews ?? []).filter((x: any) => !l?.some((y) => y._id === x._id))]); } catch (e) { toast.error(errorMessage(e, t('host_reviews.load_failed'))); } finally { setMore(false); }
  };
  const send = async () => {
    const text = reply?.text.trim() ?? '';
    if (!reply || text.length < 2 || busy) return;
    setBusy(true);
    try {
      await apiClient.respondToReview(reply.to._id, text);
      setRows((l) => l && l.map((r) => (r._id === reply.to._id ? { ...r, response: text } : r)));
      setReply(null);
      toast.success(t('host_reviews.reply_sent'));
    } catch (e: any) { toast.error([400, 409].includes(e?.response?.status) ? t('host_reviews.reply_exists') : t('host_reviews.reply_failed')); } finally { setBusy(false); }
  };
  const remove = async (r: any) => {
    if (!(await confirmAction({ title: T.ask, body: T.askSub, yes: T.del, danger: true }))) return;
    try { await apiClient.deleteReview(r._id); setRows((l) => l && l.filter((x) => x._id !== r._id)); toast.success(T.deleted); } catch (e) { toast.error(errorMessage(e, T.failed)); }
  };
  const score = (n: number) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const received = tab === 'received';
  const parts = PARTS.filter(([k]) => Number(data?.subRatingAverages?.[k]) > 0);

  return (
    <DashPage title={t('host_reviews.title')} narrow>
      {ready && !user ? <LoginFirst art="star" title={t('host_reviews.title')} /> : (
        <>
          {earner && <div className="mb-7"><Chips<Tab> value={tab} onChange={setPicked} items={[{ key: 'received', label: T.received }, { key: 'written', label: T.written }]} /></div>}
          {failed ? <Empty art="wifi" title={t('host_reviews.load_failed')} action={t('common.retry')} onClick={() => void start()} />
            : !rows ? <Skeleton rows={3} height={140} />
              : !rows.length ? (received ? <Empty art="star" title={t('host_reviews.empty_title')} sub={t('host_reviews.empty_sub')} /> : <Empty art="star" title={T.none} sub={T.noneSub} action={T.trips} href={`/${lang}/trips`} />) : (
                <>
                  {received && data?.total > 0 && (
                    <section className="mb-8 rounded-[28px] bg-surface-alt p-6 md:p-8">
                      <p className="flex items-center gap-3 text-[40px] font-bold leading-none tracking-[-0.03em]"><Star className="h-8 w-8 fill-ink" />{score(Number(data.averageRating) || 0)}</p>
                      <p className="mt-2 text-[15px] text-ink-muted">{data.total === 1 ? t('host_reviews.based_on_one') : t('host_reviews.based_on', { count: data.total })}</p>
                      {!!parts.length && <dl className="mt-6 grid grid-cols-2 gap-x-10 gap-y-3 md:grid-cols-3">{parts.map(([k, w]) => <div key={k} className="flex justify-between gap-3 text-[15px]"><dt className="text-ink-muted">{t(w)}</dt><dd className="font-semibold">{score(Number(data.subRatingAverages[k]))}</dd></div>)}</dl>}
                    </section>
                  )}
                  <ul className="divide-y divide-line">
                    {rows.map((r) => {
                      const name = received ? r.userId?.name || r.userName || t('host_reviews.guest') : r.propertyId?.title ?? r.agentId?.name ?? r.insightId?.title ?? '';
                      return (
                        <li key={r._id} className="py-7 first:pt-0">
                          <div className="flex items-center gap-3">
                            {received && <Face name={name} photo={r.userId?.profilePicture} />}
                            <div className="min-w-0 flex-1"><p className="truncate text-[16px] font-semibold">{name}</p><p className="truncate text-[14px] text-ink-muted">{[received ? r.propertyTitle : null, new Date(r.createdAt).toLocaleDateString(locale, { month: 'long', year: 'numeric' })].filter(Boolean).join(' · ')}</p></div>
                            <span role="img" aria-label={t('host_reviews.stars', { n: r.rating })} className="flex items-center gap-1 text-[15px] font-semibold"><Star className="h-4 w-4 fill-ink" />{r.rating}</span>
                          </div>
                          {r.comment && <p className="mt-3 whitespace-pre-line text-[16px] leading-6">{r.comment}</p>}
                          {r.isPublished === false && <p className="mt-2 text-[14px] font-semibold text-[#B25E02]">{T.wait}</p>}
                          {r.response ? <div className="mt-4 rounded-[20px] bg-surface-alt p-4"><p className="text-[14px] font-semibold">{received ? t('host_reviews.your_reply') : lang === 'fr' ? 'Réponse' : 'Reply'}</p><p className="mt-1 whitespace-pre-line text-[15px] leading-6 text-ink-muted">{r.response}</p></div>
                            : received && <button type="button" onClick={() => setReply({ to: r, text: '' })} className={cn(smallBtn, 'mt-4')}>{t('host_reviews.respond')}</button>}
                          {!received && <button type="button" onClick={() => void remove(r)} className="mt-3 text-[14px] font-semibold underline underline-offset-4">{T.del}</button>}
                        </li>
                      );
                    })}
                  </ul>
                  {(data?.page ?? 1) < (data?.totalPages ?? 1) && <button type="button" onClick={() => void next()} disabled={more} className={quietBtn}>{more && <Loader className="text-current" />}{T.more}</button>}
                </>
              )}
          {received && <p className="mt-6 text-[14px] text-ink-muted"><Link href={`/${lang}/dashboard/host/bookings`} className="font-semibold underline underline-offset-4">{lang === 'fr' ? 'Laisser un avis sur un voyageur depuis sa réservation' : 'Review a guest from their reservation'}</Link></p>}
        </>
      )}
      <Sheet open={!!reply} onClose={() => { if (!busy) setReply(null); }} title={t('host_reviews.reply_to', { name: reply?.to.userId?.name || reply?.to.userName || t('host_reviews.guest') })}
        footer={<button type="button" onClick={() => void send()} disabled={busy || (reply?.text.trim().length ?? 0) < 2} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{t('host_reviews.post_reply')}</button>}>
        <p className="mb-4 text-[15px] leading-6 text-ink-muted">{t('host_reviews.reply_public')}</p>
        <textarea autoFocus rows={5} maxLength={1000} value={reply?.text ?? ''} onChange={(e) => setReply((r) => r && { ...r, text: e.target.value })} placeholder={t('host_reviews.reply_placeholder')} aria-label={t('host_reviews.your_reply')} className={cn(field, 'h-auto resize-y py-3 leading-6')} />
      </Sheet>
    </DashPage>
  );
}
