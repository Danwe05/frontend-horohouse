'use client';

// One question about a listing: who asked, what they want, and the answer.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ChevronRight, Edit } from '@/components/icons';
import { blackBtn, Empty, LoginFirst, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { DashPage } from '@/components/dashboard/DashPage';
import { Face, MessageButton, phoneOf } from '@/components/dashboard/home/parts';
import { done, failed } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { INQUIRY_WORDS, type InquiryStatus } from '@/lib/inquiries';
import { idOf } from '@/lib/viewings';
import { listingHref } from '@/lib/wishlists';
import { cn } from '@/lib/utils';

const MAX = 2000;
const TEXT = {
  en: {
    back: 'Inquiries', missing: 'This inquiry can’t be found', failed: 'This inquiry could not be loaded', their: 'Their message', yours: 'Your message', wants: 'What they need',
    visit: 'Would like to visit on', budget: 'Budget', movein: 'Wants to move in on', contact: 'Prefers to be reached by', time: 'Best time',
    how: { email: 'Email', phone: 'Phone', both: 'Email or phone' } as Record<string, string>, times: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', anytime: 'Any time' } as Record<string, string>,
    answer: 'Your answer', theirAnswer: 'The answer', write: 'Write your answer', send: 'Send the answer', change: 'Change', save: 'Send the new answer', told: 'They are told as soon as you send it.', noAnswer: 'No answer yet. You will be told as soon as it comes.', on: 'Sent on {x}',
    close: 'Close this inquiry', reopen: 'Open it again', closeSub: 'Closed inquiries stay in your list.', message: 'Message', call: 'Call', email: 'Email', asked: 'Asked on {x}',
  },
  fr: {
    back: 'Demandes', missing: 'Cette demande est introuvable', failed: 'Cette demande n’a pas pu être chargée', their: 'Son message', yours: 'Votre message', wants: 'Ce qu’il lui faut',
    visit: 'Souhaite visiter le', budget: 'Budget', movein: 'Veut emménager le', contact: 'Préfère être joint par', time: 'Meilleur moment',
    how: { email: 'E-mail', phone: 'Téléphone', both: 'E-mail ou téléphone' } as Record<string, string>, times: { morning: 'Matin', afternoon: 'Après-midi', evening: 'Soir', anytime: 'N’importe quand' } as Record<string, string>,
    answer: 'Votre réponse', theirAnswer: 'La réponse', write: 'Écrivez votre réponse', send: 'Envoyer la réponse', change: 'Modifier', save: 'Envoyer la nouvelle réponse', told: 'La personne est prévenue dès l’envoi.', noAnswer: 'Pas encore de réponse. Vous serez prévenu dès qu’elle arrive.', on: 'Envoyée le {x}',
    close: 'Fermer cette demande', reopen: 'La rouvrir', closeSub: 'Les demandes fermées restent dans votre liste.', message: 'Message', call: 'Appeler', email: 'E-mail', asked: 'Posée le {x}',
  },
};

export default function InquiryPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const W = INQUIRY_WORDS[lang];
  const { formatMoney } = useCurrency();
  const uid = String(user?.id ?? user?._id ?? '');
  const [x, setX] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'failed' | 'missing' | 'ok'>('loading');
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setX(await apiClient.getInquiry(id)); setState('ok'); }
    catch (e: any) { setState([400, 403, 404].includes(e?.response?.status) ? 'missing' : 'failed'); }
  }, [id]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  if (ready && !user) return <DashPage><LoginFirst art="mail" title={T.back} /></DashPage>;
  if (state === 'missing') return <DashPage><Empty art="search" title={T.missing} action={T.back} href="/dashboard/inquiry" /></DashPage>;
  if (state === 'failed') return <DashPage><Empty art="wifi" title={T.failed} action={t('common.retry')} onClick={() => { setState('loading'); void load(); }} /></DashPage>;
  if (!x) return <DashPage><Skeleton rows={3} height={170} /></DashPage>;

  const p = x.propertyId && typeof x.propertyId === 'object' ? x.propertyId : null;
  const sent = idOf(x.userId) === uid;
  // The server's rule: whoever received it, or an admin
  const canAnswer = idOf(x.agentId) === uid || user?.role === 'admin';
  const who = (sent ? x.agentId : x.userId) ?? {};
  const name: string = who.name || W.someone;
  const phone = phoneOf((!sent && x.contactPhone) || who.phoneNumber);
  const email: string | undefined = (!sent && x.contactEmail) || who.email;
  const day = (d: string, utc = false) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', ...(utc ? { timeZone: 'UTC' } : {}) });
  const status = x.status as InquiryStatus;
  const photo = typeof p?.images?.[0] === 'string' ? p.images[0] : p?.images?.[0]?.url;
  const facts = [
    x.viewingDate && [T.visit, day(x.viewingDate, true)], x.moveInDate && [T.movein, day(x.moveInDate, true)], x.budget > 0 && [T.budget, formatMoney(x.budget)],
    x.preferredContactMethod && [T.contact, T.how[x.preferredContactMethod] ?? x.preferredContactMethod], x.preferredContactTime && [T.time, T.times[x.preferredContactTime] ?? x.preferredContactTime],
  ].filter(Boolean) as [string, string][];

  const save = async (key: string, body: any, en: string, fr: string) => {
    setBusy(key);
    try {
      await apiClient.updateInquiry(id, body);
      done(en, fr); setEditing(false); setText('');
      await load();
    } catch (e) { failed(e); } finally { setBusy(''); }
  };
  const writing = canAnswer && (editing || (!x.response && status !== 'closed'));

  return (
    <DashPage>
      <Link href="/dashboard/inquiry" className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold hover:underline"><ArrowLeft className="h-4 w-4" />{T.back}</Link>
      <p className={cn('text-[14px] font-semibold', status === 'pending' ? 'text-[#B25E02]' : status === 'responded' ? 'text-[#0B7A37]' : 'text-ink-muted')}>{status === 'pending' && !canAnswer ? W.waiting : W.status[status] ?? status}</p>
      <h1 className="mt-1 text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{W.type[x.type] ?? W.type.general}</h1>
      <p className="mt-1.5 text-[15px] text-ink-muted">{T.asked.replace('{x}', day(x.createdAt))}</p>

      <div className="mt-8 grid grid-cols-1 items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-8">
          <section className="rounded-[24px] bg-surface-alt p-6">
            <h2 className="text-[14px] font-semibold text-ink-muted">{sent ? T.yours : T.their}</h2>
            <p className="mt-2 whitespace-pre-line break-words text-[16px] leading-7">{x.message}</p>
          </section>

          {facts.length > 0 && (
            <section>
              <h2 className="mb-3 text-[20px] font-bold tracking-[-0.02em]">{T.wants}</h2>
              <dl className="divide-y divide-line rounded-[24px] border border-line px-5">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-4 text-[15px]"><dt className="text-ink-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
            </section>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="text-[20px] font-bold tracking-[-0.02em]">{canAnswer ? T.answer : T.theirAnswer}</h2>
              {canAnswer && x.response && !editing && <button type="button" onClick={() => { setText(x.response); setEditing(true); }} className={smallBtn}><Edit className="h-4 w-4" />{T.change}</button>}
            </div>
            {writing ? (
              <>
                <textarea value={text} maxLength={MAX} rows={6} onChange={(e) => setText(e.target.value)} placeholder={T.write} aria-label={T.answer} className="w-full rounded-[20px] border border-field p-4 text-[16px] leading-6 outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink" />
                <div className="mt-1 flex justify-between gap-4 text-[13px] text-ink-muted"><span>{T.told}</span><span>{text.length}/{MAX}</span></div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="button" disabled={!!busy || !text.trim() || text.trim() === x.response} onClick={() => void save('answer', { response: text.trim() }, 'Answer sent', 'Réponse envoyée')} className={blackBtn}>{busy === 'answer' && <Loader className="text-white" />}{x.response ? T.save : T.send}</button>
                  {editing && <button type="button" disabled={!!busy} onClick={() => setEditing(false)} className={quietBtn}>{t('common.cancel')}</button>}
                </div>
              </>
            ) : x.response ? (
              <div className="rounded-[24px] border border-line p-6"><p className="whitespace-pre-line break-words text-[16px] leading-7">{x.response}</p>{x.respondedAt && <p className="mt-3 text-[13px] text-ink-muted">{T.on.replace('{x}', day(x.respondedAt))}</p>}</div>
            ) : <p className="text-[15px] leading-6 text-ink-muted">{canAnswer ? T.closeSub : T.noAnswer}</p>}
          </section>

          {canAnswer && (status === 'closed'
            ? <button type="button" disabled={!!busy} onClick={() => void save('status', { status: x.response ? 'responded' : 'pending' }, 'Inquiry open again', 'Demande rouverte')} className={smallBtn}>{busy === 'status' && <Loader className="text-current" />}{T.reopen}</button>
            : <button type="button" disabled={!!busy} onClick={() => void save('status', { status: 'closed' }, 'Inquiry closed', 'Demande fermée')} className="inline-flex items-center gap-2 text-[15px] font-semibold underline underline-offset-4">{busy === 'status' && <Loader className="text-current" />}{T.close}</button>)}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-[24px] border border-line">
            <div className="flex items-center gap-4 p-5">
              <Face name={name} photo={who.profilePicture} size={56} />
              <div className="min-w-0"><p className="truncate text-[18px] font-bold tracking-[-0.01em]">{name}</p>{email && <a href={`mailto:${email}`} className="block truncate text-[14px] text-ink-muted hover:underline">{email}</a>}{phone && <p className="text-[14px] text-ink-muted">{phone}</p>}</div>
            </div>
            <div className="flex divide-x divide-line border-t border-line text-[15px] font-semibold">
              {idOf(who) && <MessageButton to={idOf(who)} listing={idOf(p) || undefined} className="flex-1 py-3.5 hover:bg-surface-alt">{T.message}</MessageButton>}
              {phone && <a href={`tel:${phone}`} className="flex-1 py-3.5 text-center hover:bg-surface-alt">{T.call}</a>}
              {email && <a href={`mailto:${email}`} className="flex-1 py-3.5 text-center hover:bg-surface-alt">{T.email}</a>}
            </div>
          </div>
          {p ? (
            <Link href={listingHref(lang, p)} className="flex items-center gap-4 rounded-[24px] border border-line p-4 transition-colors hover:bg-surface-alt">
              <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-surface-alt">{photo ? <img src={sized(photo, 200)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="house" size={48} className="text-ink-faint" />}</span>
              <span className="min-w-0 flex-1"><span className="line-clamp-2 text-[16px] font-bold leading-snug">{p.title}</span><span className="mt-0.5 block truncate text-[14px] text-ink-muted">{[p.neighborhood, p.city].filter(Boolean).join(', ')}</span>{p.price > 0 && <span className="block text-[14px] font-semibold">{formatMoney(p.price)}</span>}</span>
              <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
            </Link>
          ) : <p className="rounded-[24px] bg-surface-alt p-5 text-[15px] text-ink-muted">{W.gone}</p>}
        </aside>
      </div>
    </DashPage>
  );
}
