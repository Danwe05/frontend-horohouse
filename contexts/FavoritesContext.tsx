'use client';

// The one place that knows which homes are saved. Every heart on the site asks here and saves
// through here, so they always agree. A heart turns at once; the server follows, and if it refuses
// the heart goes back.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import SaveToWishlistDialog from '@/components/wishlists/SaveToWishlistDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import apiClient from '@/lib/api';

interface Favorites {
  isFavorite: (id: string) => boolean;
  /** Saves or removes a home; someone signed out signs in first, and the home is saved after */
  toggleFavorite: (id: string) => void;
  /** Asks the server again, after lists were changed */
  refetch: () => Promise<void>;
}

const Context = createContext<Favorites | null>(null);

export function useFavorites(): Favorites {
  const c = useContext(Context);
  if (!c) throw new Error('useFavorites needs FavoritesProvider'); // silent before: hearts never turned red
  return c;
}

const TEXT = {
  en: { saved: 'Saved to your wishlists', removed: 'Removed from your wishlists', failed: 'That didn’t work. Please try again.', list: 'Choose a list' },
  fr: { saved: 'Ajouté à vos favoris', removed: 'Retiré de vos favoris', failed: 'Cela n’a pas fonctionné. Réessayez.', list: 'Choisir une liste' },
};

// A heart touched while signed out, kept for this tab until the person is back
const WAITING = 'hh_heart';
const keep = (id: string) => { try { sessionStorage.setItem(WAITING, JSON.stringify({ id, at: Date.now() })); } catch { /* private window */ } };
const take = (): string | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(WAITING) ?? 'null');
    sessionStorage.removeItem(WAITING);
    return v && Date.now() - v.at < 30 * 60_000 ? String(v.id) : null;
  } catch { return null; }
};

const idsOf = (data: any): string[] => {
  const l = [data, data?.favorites, data?.data?.favorites, data?.data].find(Array.isArray) ?? [];
  return l.map((x: any) => (typeof x === 'string' ? x : x?.propertyId ?? x?.property?._id ?? x?._id ?? x?.id)).filter(Boolean).map(String);
};

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { language } = useLanguage();
  const router = useRouter();
  const path = usePathname();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const uid = isAuthenticated ? String((user as any)?.id ?? (user as any)?._id ?? 'me') : null;

  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const [choosing, setChoosing] = useState<string | null>(null);
  // Always current, for taps that come faster than the screen is redrawn
  const now = useRef<ReadonlySet<string>>(ids);
  const owner = useRef<string | null>(uid);
  owner.current = uid;
  /** Hearts whose server request is still on its way, and what the person wants */
  const wanted = useRef(new Map<string, boolean>());
  /** Whose hearts are on screen */
  const shownFor = useRef<string | null>(null);

  const mark = useCallback((id: string, on: boolean) => {
    const next = new Set(now.current);
    if (on) next.add(id); else next.delete(id);
    now.current = next;
    setIds(next);
  }, []);

  const refetch = useCallback(async () => {
    if (!uid) return;
    const next = new Set(idsOf(await apiClient.getFavorites()));
    if (owner.current !== uid) return;
    // An answer that left before a tap must not undo it
    wanted.current.forEach((on, id) => { if (on) next.add(id); else next.delete(id); });
    now.current = next;
    setIds(next);
  }, [uid]);

  // Another person, or nobody: start again. A failed load is tried again, and when the tab comes back.
  useEffect(() => {
    if (shownFor.current !== uid) {
      shownFor.current = uid;
      now.current = new Set();
      setIds(now.current);
      wanted.current = new Map();
      setChoosing(null);
    }
    if (!uid) return;
    let loaded = false; let live = true; let timer: ReturnType<typeof setTimeout>;
    const load = (tries: number) => {
      refetch().then(() => { loaded = true; }).catch(() => { if (live && tries > 0) timer = setTimeout(() => load(tries - 1), 4000); });
    };
    load(2);
    const back = () => { if (document.visibilityState === 'visible' && !loaded) load(0); };
    document.addEventListener('visibilitychange', back);
    return () => { live = false; clearTimeout(timer); document.removeEventListener('visibilitychange', back); };
  }, [uid, refetch]);

  const send = useCallback(async (id: string, on: boolean) => {
    mark(id, on);
    // Already asking the server about this home: it is told the last wish when it has answered
    const mine = wanted.current; // another person gets a new one
    if (mine.has(id)) { mine.set(id, on); return; }
    mine.set(id, on);
    let server = !on;
    try {
      while (wanted.current === mine && mine.get(id) !== server) {
        const want = mine.get(id)!;
        await (want ? apiClient.addToFavorites(id) : apiClient.removeFromFavorites(id));
        server = want;
      }
      if (wanted.current !== mine) return;
      mine.delete(id);
      if (server) toast.success(T.saved, { id: `heart-${id}`, action: { label: T.list, onClick: () => setChoosing(id) } });
      else toast.success(T.removed, { id: `heart-${id}`, action: undefined });
    } catch {
      if (wanted.current !== mine) return;
      mine.delete(id);
      mark(id, server);
      toast.error(T.failed, { id: `heart-${id}`, action: undefined });
    }
  }, [mark, T]);

  const login = useCallback(() => {
    const here = `${path ?? '/'}${window.location.search}`;
    router.push(`/${language}/auth/login?redirect=${encodeURIComponent(here)}`);
  }, [language, path, router]);

  const early = useRef(false);
  const toggleFavorite = useCallback((id: string) => {
    if (uid) { void send(id, !now.current.has(id)); return; }
    keep(id);
    // Who this is isn't known yet, just after the page opened: decided below
    if (isLoading) early.current = true; else login();
  }, [uid, isLoading, send, login]);

  useEffect(() => {
    if (isLoading) return;
    if (uid) { const id = take(); if (id) void send(id, true); } else if (early.current) login();
    early.current = false;
  }, [isLoading, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({ isFavorite: (id: string) => ids.has(id), toggleFavorite, refetch }), [ids, toggleFavorite, refetch]);
  return (
    <Context.Provider value={value}>
      {children}
      {choosing && <SaveToWishlistDialog open onClose={() => setChoosing(null)} propertyId={choosing} onSaved={() => mark(choosing, true)} onUnsaved={() => mark(choosing, false)} />}
    </Context.Provider>
  );
}
