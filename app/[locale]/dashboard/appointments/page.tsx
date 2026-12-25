'use client';

// Viewings of your listings: confirm, suggest another time, cancel, and say if it happened.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { isEarner } from '@/components/account/me';
import { blackBtn, Empty, LoginFirst, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { PersonCard, phoneOf, useNow } from '@/components/dashboard/home/parts';
import { MyViewings } from '@/components/dashboard/viewings/MyViewings';
import { AddSheet, CancelSheet, MoveSheet } from '@/components/dashboard/viewings/sheets';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { idOf, isOpen, splitViewings, viewingsApi, viewingWhen } from '@/lib/viewings';

type Tab = 'upcoming' | 'past';

/** Hosts, landlords and agents see who visits their places; everyone else the visits they asked for */
export default function ViewingsPage() {
  const { ready, user } = useSignedIn();
  const mine = useSearchParams()?.get('mine') === '1';
  if (ready && user && (mine || !(isEarner(user.role) || user.role === 'admin'))) return <MyViewings />;
  return <ForMyListings />;
}

function ForMyListings() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const now = useNow();
  const uid = user?.id ?? user?._id;
  const [all, setAll] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [busy, setBusy] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ kind: 'move' | 'cancel'; v: any } | { kind: 'add' } | null>(null);

  const load = useCallback(() => { setFailed(false); viewingsApi.forMyListings().then(setAll).catch(() => setFailed(true)); }, []);
  useEffect(() => { if (uid && (isEarner(user?.role) || user?.role === 'admin')) load(); }, [uid, user?.role, load]);

  const g = useMemo(() => splitViewings(all ?? [], now ?? 0), [all, now]);
  const act = async (v: any, fn: (id: string) => Promise<any>) => {
    setBusy(v._id);
    try { await fn(v._id); load(); } catch (e) { toast.error(errorMessage(e, t('viewings.action_failed'))); } finally { setBusy(null); }
  };
  const status = (v: any): { text: string; tone?: 'good' | 'wait' } => {
    if (v.status === 'completed') return { text: t('viewings.status_done'), tone: 'good' };
    if (v.status === 'no-show') return { text: t('viewings.status_no_show') };
    if (!isOpen(v)) return { text: v.cancelledBy === 'client' ? t('viewings.status_cancelled_client') : t('viewings.status_cancelled_agent') };
    if (Date.parse(v.date) < (now ?? 0)) return { text: t('viewings.status_to_close'), tone: 'wait' };
    return v.confirmedAt ? { text: v.status === 'rescheduled' ? t('viewings.status_moved') : t('viewings.status_confirmed'), tone: 'good' } : { text: t('viewings.status_to_confirm'), tone: 'wait' };
  };
  const type = (x: string) => (x === 'virtual' ? t('viewings.type_virtual') : x === 'phone-call' ? t('viewings.type_phone_call') : t('viewings.type_in_person'));
  const toClose = g.past.filter(isOpen).length;
  const rows = g[tab];

  return (
    <DashPage title={t('viewings.tab_title')} sub={t('viewings.empty_agent_sub')} actions={user && <button type="button" onClick={() => setSheet({ kind: 'add' })} className={blackBtn}>{lang === 'fr' ? 'Noter une visite' : 'Note a viewing'}</button>}>
      {ready && !user ? <LoginFirst art="calendar" title={t('viewings.tab_title')} /> : (
        <>
          <Chips<Tab> value={tab} onChange={setTab} items={[{ key: 'upcoming', label: t('viewings.tab_upcoming'), count: all ? g.upcoming.length : undefined }, { key: 'past', label: t('viewings.tab_past'), count: all ? g.past.length : undefined }]} />
          {!!toClose && <p className="mt-4 text-[14px] font-medium text-[#B25E02]">{t('viewings.to_close_hint', { count: toClose })}</p>}
          <div className="mt-6">
            {failed && !all ? <Empty art="wifi" title={t('viewings.load_failed')} action={t('viewings.retry')} onClick={load} />
              : !all || !now ? <Skeleton rows={2} height={190} />
                : !rows.length ? <Empty art="calendar" title={tab === 'past' ? t('viewings.empty_past') : t('viewings.empty_agent')} sub={tab === 'past' ? undefined : t('viewings.empty_agent_sub')} /> : (
                  <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {rows.map((v) => {
                      const s = status(v);
                      const open = isOpen(v);
                      const over = Date.parse(v.date) < now;
                      const off = busy === v._id;
                      return (
                        <PersonCard key={v._id} href={`/dashboard/appointments/${v._id}`} when={viewingWhen(v.date, locale)} name={v.clientName || v.clientId?.name || t('viewings.client_fallback')} photo={v.clientId?.profilePicture}
                          title={v.propertyId?.title ?? v.title ?? t('viewings.listing_fallback')} line={type(v.type)} extra={s.text} extraTone={s.tone}
                          personId={idOf(v.clientId) || undefined} listingId={idOf(v.propertyId) || undefined} phone={open ? phoneOf(v.clientPhone ?? v.clientId?.phoneNumber) : undefined}
                          actions={!open ? undefined : over ? (
                            <>
                              <button type="button" disabled={off} onClick={() => void act(v, viewingsApi.complete)} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>{t('viewings.mark_done')}</button>
                              <button type="button" disabled={off} onClick={() => void act(v, viewingsApi.noShow)} className={smallBtn}>{t('viewings.mark_no_show')}</button>
                            </>
                          ) : (
                            <>
                              {!v.confirmedAt && <button type="button" disabled={off} onClick={() => void act(v, viewingsApi.confirm)} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>{t('viewings.confirm')}</button>}
                              <button type="button" disabled={off} onClick={() => setSheet({ kind: 'move', v })} className={smallBtn}>{t('viewings.move')}</button>
                              <button type="button" disabled={off} onClick={() => setSheet({ kind: 'cancel', v })} className={smallBtn}>{t('viewings.cancel')}</button>
                            </>
                          )} />
                      );
                    })}
                  </div>
                )}
          </div>
          {sheet?.kind === 'move' && <MoveSheet viewing={sheet.v} onClose={() => setSheet(null)} onDone={load} />}
          {sheet?.kind === 'cancel' && <CancelSheet viewing={sheet.v} onClose={() => setSheet(null)} onDone={load} />}
          {sheet?.kind === 'add' && <AddSheet onClose={() => setSheet(null)} onDone={load} />}
        </>
      )}
    </DashPage>
  );
}
