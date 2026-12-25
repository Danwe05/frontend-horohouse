'use client';

// One viewing: who comes, where, what to do next, and private notes.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft } from '@/components/icons';
import { blackBtn, Empty, field, LoginFirst, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { DashPage } from '@/components/dashboard/DashPage';
import { Face, MessageButton, phoneOf, useNow } from '@/components/dashboard/home/parts';
import { CancelSheet, MoveSheet } from '@/components/dashboard/viewings/sheets';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { idOf, isOpen, viewingsApi, viewingWhen } from '@/lib/viewings';

const TEXT = {
  en: { minutes: (n: number) => `${n} min`, notes: 'Your notes', notesSub: 'The client doesn’t see them.', note: 'Write a note', add: 'Add', added: 'Note added', said: 'Message from the client', missing: 'Viewing not found', missingSub: 'It may have been deleted, or it belongs to someone else.', confirmed: 'Confirmed', waiting: 'Waiting for your answer', error: 'That didn’t work. Try again.' },
  fr: { minutes: (n: number) => `${n} min`, notes: 'Vos notes', notesSub: 'Le client ne les voit pas.', note: 'Écrire une note', add: 'Ajouter', added: 'Note ajoutée', said: 'Message du client', missing: 'Visite introuvable', missingSub: 'Elle a peut-être été supprimée, ou appartient à quelqu’un d’autre.', confirmed: 'Confirmée', waiting: 'En attente de votre réponse', error: 'Cela n’a pas marché. Réessayez.' },
};

export default function ViewingPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const now = useNow();
  const uid = user?.id ?? user?._id;
  const [v, setV] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<'move' | 'cancel' | null>(null);
  const load = useCallback(async () => { setFailed(false); try { setV(await apiClient.getAppointment(id)); } catch { setFailed(true); } }, [id]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);
  const run = async (fn: () => Promise<any>, said?: string) => {
    setBusy(true);
    try { await fn(); await load(); if (said) toast.success(said); return true; } catch (e) { toast.error(errorMessage(e, T.error)); return false; } finally { setBusy(false); }
  };

  const home = v?.propertyId && typeof v.propertyId === 'object' ? v.propertyId : null;
  const name = v?.clientName || v?.clientId?.name || t('viewings.client_fallback');
  const phone = phoneOf(v?.clientPhone ?? v?.clientId?.phoneNumber);
  const open = !!v && isOpen(v);
  const over = !!v && !!now && Date.parse(v.date) < now;
  const state = !v ? '' : v.status === 'completed' ? t('viewings.status_done') : v.status === 'no-show' ? t('viewings.status_no_show')
    : !open ? (v.cancelledBy === 'client' ? t('viewings.status_cancelled_client') : t('viewings.status_cancelled_agent'))
      : over ? t('viewings.status_to_close') : v.confirmedAt ? T.confirmed : T.waiting;
  const good = v?.status === 'completed' || (open && !over && v.confirmedAt);
  const photo = home?.images?.[0]?.url;
  const said = v?.description || v?.message;

  return (
    <DashPage narrow>
      <Link href={`/${lang}/dashboard/appointments`} className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold"><ArrowLeft className="h-[18px] w-[18px]" />{t('viewings.tab_title')}</Link>
      {ready && !user ? <LoginFirst art="calendar" title={t('viewings.tab_title')} />
        : failed && !v ? <Empty art="calendar" title={T.missing} sub={T.missingSub} action={t('viewings.retry')} onClick={() => void load()} />
          : !v ? <Skeleton rows={3} height={130} /> : (
            <div className="space-y-5">
              <header>
                <p className={cn('text-[15px] font-semibold', good ? 'text-[#0B7A37]' : open ? 'text-[#B25E02]' : 'text-ink-muted')}>{state}</p>
                <h1 className="mt-1 text-[28px] font-bold leading-tight tracking-[-0.03em] first-letter:uppercase md:text-[34px]">{viewingWhen(v.date, locale)}</h1>
                {!!v.duration && <p className="mt-1.5 text-[15px] text-ink-muted">{T.minutes(v.duration)}</p>}
              </header>
              {open && (
                <div className="flex flex-wrap gap-2.5">
                  {over ? (
                    <>
                      <button type="button" disabled={busy} onClick={() => void run(() => viewingsApi.complete(id))} className={blackBtn}>{t('viewings.mark_done')}</button>
                      <button type="button" disabled={busy} onClick={() => void run(() => viewingsApi.noShow(id))} className={quietBtn}>{t('viewings.mark_no_show')}</button>
                    </>
                  ) : (
                    <>
                      {!v.confirmedAt && <button type="button" disabled={busy} onClick={() => void run(() => viewingsApi.confirm(id))} className={blackBtn}>{t('viewings.confirm')}</button>}
                      <button type="button" disabled={busy} onClick={() => setSheet('move')} className={quietBtn}>{t('viewings.move')}</button>
                      <button type="button" disabled={busy} onClick={() => setSheet('cancel')} className={quietBtn}>{t('viewings.cancel')}</button>
                    </>
                  )}
                </div>
              )}
              <section className="flex flex-wrap items-center gap-4 rounded-[24px] border border-line p-5">
                <Face name={name} photo={v.clientId?.profilePicture} />
                <div className="min-w-0 flex-1"><p className="truncate text-[17px] font-bold">{name}</p>{(phone || v.clientEmail) && <p className="truncate text-[14px] text-ink-muted">{[phone, v.clientEmail].filter(Boolean).join(' · ')}</p>}</div>
                <div className="flex w-full gap-2 sm:w-auto">
                  {idOf(v.clientId) && <MessageButton to={idOf(v.clientId)} listing={idOf(v.propertyId) || undefined} className={cn(smallBtn, 'flex-1')}>{t('today.message')}</MessageButton>}
                  {phone && <a href={`tel:${phone}`} className={cn(smallBtn, 'flex-1')}>{t('today.call')}</a>}
                </div>
              </section>
              {home && (
                <Link href={`/${lang}/properties/${idOf(home)}`} className="flex items-center gap-4 rounded-[24px] border border-line p-4 transition-colors hover:bg-surface-alt">
                  {photo ? <img src={sized(photo, 240)} alt="" className="h-[76px] w-[76px] shrink-0 rounded-2xl object-cover" /> : <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-2xl bg-surface-hover"><ArtIcon name="house-day" size={52} className="text-ink-faint" /></span>}
                  <span className="min-w-0"><span className="block truncate text-[16px] font-semibold">{home.title ?? t('viewings.listing_fallback')}</span><span className="mt-0.5 block text-[14px] text-ink-muted">{v.location || [home.address, home.city].filter(Boolean).join(', ')}</span></span>
                </Link>
              )}
              {said && <section className="rounded-[24px] bg-surface-alt p-5"><h2 className="text-[16px] font-bold">{T.said}</h2><p className="mt-1.5 whitespace-pre-line text-[15px] leading-6">{said}</p></section>}
              <section className="pt-3">
                <h2 className="text-[20px] font-bold tracking-[-0.02em]">{T.notes}</h2>
                <p className="mt-0.5 text-[14px] text-ink-muted">{T.notesSub}</p>
                {!!v.notes?.length && <ul className="mt-4 space-y-4">{v.notes.map((n: any, i: number) => <li key={n._id ?? i}><p className="whitespace-pre-line text-[15px] leading-6">{n.content}</p><p className="text-[13px] text-ink-muted">{viewingWhen(n.createdAt, locale)}</p></li>)}</ul>}
                <form onSubmit={(e) => { e.preventDefault(); void run(() => apiClient.addAppointmentNote(id, note.trim()), T.added).then((ok) => { if (ok) setNote(''); }); }} className="mt-4 flex items-start gap-2.5">
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} placeholder={T.note} aria-label={T.note} className={cn(field, 'h-auto resize-none py-3 leading-6')} />
                  <button type="submit" disabled={busy || !note.trim()} className={blackBtn}>{busy && note.trim() && <Loader className="text-current" />}{T.add}</button>
                </form>
              </section>
            </div>
          )}
      {v && sheet === 'move' && <MoveSheet viewing={v} onClose={() => setSheet(null)} onDone={() => void load()} />}
      {v && sheet === 'cancel' && <CancelSheet viewing={v} onClose={() => setSheet(null)} onDone={() => void load()} />}
    </DashPage>
  );
}
