'use client';

// "Save to wishlist", like the app: pick one of my lists (or several) or create a new one.
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Heart, Plus } from '@/components/icons';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useLanguage } from '@/contexts/LanguageContext';
import { wishlistsApi, type WishlistSummary } from '@/lib/wishlists';
import { cn } from '@/lib/utils';

const TEXT = {
  en: {
    save: 'Save to wishlist', createTitle: 'Create wishlist', name: 'Name', placeholder: 'Summer in Kribi',
    create: 'Create', cancel: 'Cancel', newList: 'Create a new wishlist', savedTo: (n: string) => `Saved to ${n}`,
    removedFrom: (n: string) => `Removed from ${n}`, error: 'Something went wrong', count: (n: number) => `${n} saved`, all: 'See all wishlists',
  },
  fr: {
    save: 'Enregistrer dans une liste', createTitle: 'Créer une liste', name: 'Nom', placeholder: 'Été à Kribi',
    create: 'Créer', cancel: 'Annuler', newList: 'Créer une nouvelle liste', savedTo: (n: string) => `Enregistré dans ${n}`,
    removedFrom: (n: string) => `Retiré de ${n}`, error: 'Une erreur est survenue', count: (n: number) => `${n} enregistré(s)`, all: 'Voir toutes les listes',
  },
};

export default function SaveToWishlistDialog({
  open, onClose, propertyId, onSaved, onUnsaved,
}: {
  open: boolean;
  onClose: () => void;
  propertyId: string;
  /** Now in at least one list (and so a favorite) */
  onSaved?: () => void;
  /** Taken out of its last list */
  onUnsaved?: () => void;
}) {
  const { language } = useLanguage();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const [lists, setLists] = useState<WishlistSummary[] | null>(null);
  const [inLists, setInLists] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !propertyId) return;
    let alive = true;
    setLists(null);
    setCreating(false);
    setName('');
    Promise.all([wishlistsApi.mine(), wishlistsApi.containing(propertyId)])
      .then(([mine, containing]) => {
        if (!alive) return;
        const arr = Array.isArray(mine) ? mine : [];
        setLists(arr);
        setInLists(new Set(Array.isArray(containing) ? containing : []));
        if (!arr.length) setCreating(true);
      })
      .catch(() => { if (alive) { setLists([]); setCreating(true); } });
    return () => { alive = false; };
  }, [open, propertyId]);

  const errorText = (e: any) => {
    const m = e?.response?.data?.message;
    return typeof m === 'string' ? m : T.error;
  };

  const toggle = async (l: WishlistSummary) => {
    if (busy) return;
    const has = inLists.has(l.id);
    setBusy(l.id);
    try {
      if (has) await wishlistsApi.removeProperty(l.id, propertyId);
      else await wishlistsApi.add(l.id, propertyId);
      const next = new Set(inLists);
      if (has) next.delete(l.id); else next.add(l.id);
      setInLists(next);
      if (has) {
        toast.success(T.removedFrom(l.name));
        if (next.size === 0) onUnsaved?.();
      } else {
        toast.success(T.savedTo(l.name));
        onSaved?.();
        onClose();
      }
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const create = async () => {
    const n = name.trim();
    if (!n) return;
    setBusy('new');
    try {
      await wishlistsApi.create(n, propertyId);
      toast.success(T.savedTo(n));
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-[520px] rounded-2xl p-6">
        <DialogTitle className="text-[20px] font-semibold text-ink text-center">
          {creating && lists?.length ? T.createTitle : T.save}
        </DialogTitle>

        {lists === null ? (
          <div className="flex justify-center py-10"><Loader size="large" /></div>
        ) : creating ? (
          <div className="mt-4">
            <label htmlFor="wl-name" className="text-[14px] font-medium text-ink">{T.name}</label>
            <input
              id="wl-name"
              autoFocus
              value={name}
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void create(); }}
              placeholder={T.placeholder}
              className="mt-1 w-full h-12 px-4 rounded-full border border-field text-[16px] focus:outline-none focus:ring-2 focus:ring-ink"
            />
            <p className="text-[13px] text-ink-muted mt-1 text-right">{name.length}/50</p>
            <div className="flex justify-between items-center mt-5">
              {lists.length > 0 ? (
                <button onClick={() => setCreating(false)} className="text-[15px] font-semibold underline text-ink">{T.cancel}</button>
              ) : <span />}
              <button
                disabled={!name.trim() || busy === 'new'}
                onClick={create}
                className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40"
              >
                {busy === 'new' ? <Loader className="text-current" /> : T.create}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4 max-h-[50vh] overflow-y-auto">
              {lists.map((l) => {
                const has = inLists.has(l.id);
                return (
                  <button key={l.id} onClick={() => toggle(l)} className="text-left group" aria-pressed={has}>
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-surface-alt">
                      {l.coverUrls?.[0] ? (
                        <img src={l.coverUrls[0]} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Heart className="w-8 h-8 text-ink-faint" /></div>
                      )}
                      {(has || busy === l.id) && (
                        <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white flex items-center justify-center shadow">
                          {busy === l.id ? <Loader className="text-current" /> : <Check className="w-4 h-4 text-ink" />}
                        </span>
                      )}
                    </div>
                    <p className="text-[15px] font-medium text-ink mt-2 truncate">{l.name}</p>
                    <p className="text-[13px] text-ink-muted">{T.count(l.count)}</p>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-line">
              <Link href={`/${language}/wishlists`} onClick={onClose} className="text-[15px] font-semibold underline text-ink">{T.all}</Link>
              <button onClick={() => setCreating(true)} className={cn('h-11 px-5 rounded-full bg-ink text-white font-semibold flex items-center gap-2')}>
                <Plus className="w-4 h-4" />{T.newList}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
