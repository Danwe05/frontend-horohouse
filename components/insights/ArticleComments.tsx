'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Confirm, field, blackBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Person } from '@/components/property/listing/parts';
import { useInsightReviews } from '@/hooks/useReviews';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

const TEXT = {
  en: { title: 'Comments', ph: 'Write a comment', post: 'Post', login: 'Log in', loginSub: 'Log in to write a comment.', none: 'No comments yet.', remove: 'Delete', ask: 'Delete this comment?', askSub: 'You can’t undo this.', reply: (n: string) => `Answer from ${n}`, prev: 'Previous', next: 'Next' },
  fr: { title: 'Commentaires', ph: 'Écrire un commentaire', post: 'Publier', login: 'Se connecter', loginSub: 'Connectez-vous pour écrire un commentaire.', none: 'Aucun commentaire pour l’instant.', remove: 'Supprimer', ask: 'Supprimer ce commentaire ?', askSub: 'Cette action est définitive.', reply: (n: string) => `Réponse de ${n}`, prev: 'Précédent', next: 'Suivant' },
};

export default function ArticleComments({ insightId }: { insightId: string }) {
  const { lang, locale } = useAppText();
  const T = TEXT[lang];
  const { ready, user } = useSignedIn();
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState<string | null>(null);
  const { reviews, loading, error, totalPages, createReview, deleteReview } = useInsightReviews(insightId, page, 10);
  const me = user?._id ?? user?.id;
  const send = async () => {
    setBusy(true);
    try { if (await createReview({ rating: 5, comment: text.trim() })) setText(''); } finally { setBusy(false); }
  };
  return (
    <section>
      <h2 className="text-[22px] font-bold tracking-[-0.02em]">{T.title}</h2>
      {ready && (user ? (
        <div className="mt-5">
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder={T.ph} aria-label={T.ph} className={cn(field, 'h-auto resize-none py-3 leading-6')} />
          <div className="mt-3 flex justify-end"><button type="button" disabled={!text.trim() || busy} onClick={() => void send()} className={blackBtn}>{busy && <Loader className="text-current" />}{T.post}</button></div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-surface-alt p-5">
          <p className="text-[15px] text-ink-muted">{T.loginSub}</p>
          <Link href={`/${lang}/auth/login?redirect=${encodeURIComponent(typeof window === 'undefined' ? '' : window.location.pathname)}`} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>{T.login}</Link>
        </div>
      ))}
      <div className="mt-7">
        {loading && !reviews.length ? <Skeleton rows={2} /> : error ? <p className="text-[15px] text-destructive">{error}</p>
          : !reviews.length ? <p className="text-[15px] text-ink-muted">{T.none}</p> : (
            <ul className="space-y-7">
              {reviews.map((r) => (
                <li key={r._id} className="flex gap-3.5">
                  <Person name={r.userName || '?'} photo={r.userId?.profilePicture} size={42} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold">{r.userName} <span className="font-normal text-ink-muted">· {new Date(r.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}</span></p>
                    <p className="mt-1 whitespace-pre-line text-[15px] leading-6">{r.comment}</p>
                    {r.response && <div className="mt-3 rounded-2xl bg-surface-alt p-4 text-[15px] leading-6"><p className="font-semibold">{T.reply(r.respondedBy?.name || 'HoroHouse')}</p>{r.response}</div>}
                    {!!me && (me === r.userId?._id || user?.role === 'admin') && <button type="button" onClick={() => setGone(r._id)} className="mt-1.5 text-[14px] font-semibold underline underline-offset-4">{T.remove}</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        {totalPages > 1 && <div className="mt-7 flex justify-center gap-3"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} className={smallBtn}>{T.prev}</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)} className={smallBtn}>{T.next}</button></div>}
      </div>
      <Confirm open={!!gone} onClose={() => setGone(null)} title={T.ask} body={T.askSub} yes={T.remove} danger onYes={async () => { if (gone && await deleteReview(gone)) setGone(null); }} />
    </section>
  );
}
