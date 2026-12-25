'use client';

// Privacy: the people you blocked (same list as the app, /chat/blocks) and where to read
// how HoroHouse uses your data.
import { done } from '@/components/feedback/notify';
import { useCallback, useEffect, useState } from 'react';
import { Person as Face } from '@/components/property/listing/parts';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { LinkItem, List, Skeleton, smallBtn } from './ui';

type Person = { _id: string; name: string; profilePicture?: string };

const TEXT = {
  en: {
    title: 'Privacy',
    sub: 'Who can reach you, and how HoroHouse uses your data.',
    blocked: 'Blocked people',
    blockedSub: 'People you blocked can’t write to or call you. Block someone from a conversation.',
    empty: 'You haven’t blocked anyone.',
    unblock: 'Unblock',
    failed: 'That didn’t work. Check your connection and try again.',
    loadFailed: 'Couldn’t load the people you blocked.',
    retry: 'Retry',
    data: 'Your data',
    policy: 'Privacy policy',
    policySub: 'What we collect, why, and how long we keep it.',
    cookies: 'Cookies',
    cookiesSub: 'The cookies this website uses.',
    del: 'Delete your account',
    delSub: 'Under Pause or delete.',
  },
  fr: {
    title: 'Confidentialité',
    sub: 'Qui peut vous contacter, et comment HoroHouse utilise vos données.',
    blocked: 'Personnes bloquées',
    blockedSub: 'Les personnes bloquées ne peuvent ni vous écrire ni vous appeler. Bloquez quelqu’un depuis une conversation.',
    empty: 'Vous n’avez bloqué personne.',
    unblock: 'Débloquer',
    failed: 'Cela n’a pas fonctionné. Vérifiez votre connexion et réessayez.',
    loadFailed: 'Impossible de charger les personnes bloquées.',
    retry: 'Réessayer',
    data: 'Vos données',
    policy: 'Politique de confidentialité',
    policySub: 'Ce que nous collectons, pourquoi, et combien de temps nous le gardons.',
    cookies: 'Cookies',
    cookiesSub: 'Les cookies utilisés par ce site.',
    del: 'Supprimer votre compte',
    delSub: 'Dans Pause ou suppression.',
  },
};

export default function Privacy() {
  const { language } = useLanguage();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const [people, setPeople] = useState<Person[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const res: any = await apiClient.request({ method: 'GET', url: '/chat/blocks' });
      setPeople(Array.isArray(res) ? res : res?.data ?? []);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const unblock = async (p: Person) => {
    setBusyId(p._id);
    setError(null);
    try {
      await apiClient.request({ method: 'DELETE', url: `/chat/blocks/${p._id}` });
      setPeople((list) => (list ?? []).filter((x) => x._id !== p._id));
      done('Person unblocked', 'Personne débloquée');
    } catch {
      setError(T.failed);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <h2 className="text-[18px] font-bold tracking-[-0.01em]">{T.blocked}</h2>
      <p className="mt-1 text-[14px] leading-5 text-ink-muted">{T.blockedSub}</p>
      <div className="mt-4">
        {loadError ? <p className="text-[15px] text-ink-muted">{T.loadFailed} <button type="button" onClick={() => void load()} className="font-semibold text-ink underline underline-offset-2">{T.retry}</button></p>
          : !people ? <Skeleton rows={1} />
            : people.length === 0 ? <p className="rounded-[20px] bg-surface-alt px-5 py-4 text-[15px]">{T.empty}</p>
              : (
                <List>
                  {people.map((p) => (
                    <div key={p._id} className="flex items-center gap-4 px-5 py-4">
                      <Face name={p.name} photo={p.profilePicture} size={44} />
                      <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{p.name}</span>
                      <button type="button" onClick={() => void unblock(p)} disabled={!!busyId} className={smallBtn}>{T.unblock}</button>
                    </div>
                  ))}
                </List>
              )}
        {error && <p role="alert" className="mt-3 text-[14px] text-destructive">{error}</p>}
      </div>
      <List title={T.data}>
        <LinkItem art="lock" href={`/${language}/privacy`} title={T.policy} sub={T.policySub} />
        <LinkItem art="clipboard" href={`/${language}/cookies`} title={T.cookies} sub={T.cookiesSub} />
        <LinkItem art="box" href={`/${language}/account/close`} title={T.del} sub={T.delSub} />
      </List>
    </>
  );
}
