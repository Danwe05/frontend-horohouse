'use client';

// Saves the current search, or changes the name, city and alerts of a saved one.
import { useState } from 'react';
import { blackBtn, field } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { useAppText } from '@/lib/app-text';
import { cityName, searchTitle, type Query } from '@/lib/listing-search';
import { criteriaOf, filtersLine, FREQS, type SavedSearch } from '@/lib/saved-search';
import { cn } from '@/lib/utils';

export const FREQ_TEXT = {
  en: { instant: ['As they arrive', 'Checked every hour'], daily: ['Once a day', ''], weekly: ['Once a week', ''], never: ['No alerts', 'Only keep the search'] },
  fr: { instant: ['Dès leur arrivée', 'Vérifié toutes les heures'], daily: ['Une fois par jour', ''], weekly: ['Une fois par semaine', ''], never: ['Sans alerte', 'Garder seulement la recherche'] },
};
const TEXT = {
  en: { save: 'Save this search', edit: 'Change this search', name: 'Name', city: 'City', alerts: 'Tell me about new places', go: 'Save' },
  fr: { save: 'Enregistrer cette recherche', edit: 'Modifier cette recherche', name: 'Nom', city: 'Ville', alerts: 'Me prévenir des nouveaux logements', go: 'Enregistrer' },
};

export default function SaveSearchModal({ initial, query, onClose, onSave }: { initial?: SavedSearch; query?: Query; onClose: () => void; onSave: (data: any) => Promise<unknown> }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const [name, setName] = useState(initial?.name ?? searchTitle(lang, query ?? {}));
  const [city, setCity] = useState<string>(initial?.searchCriteria?.city ?? '');
  const [freq, setFreq] = useState<string>(initial?.notificationFrequency ?? 'daily');
  const [busy, setBusy] = useState(false);
  const criteria = initial ? initial.searchCriteria : criteriaOf(query ?? {});
  const go = async () => {
    setBusy(true);
    const { city: _old, ...rest } = criteria;
    const next = initial ? { ...rest, ...(city.trim() ? { city: cityName(city) } : {}) } : criteria;
    try { await onSave({ name: name.trim(), searchCriteria: next, notificationFrequency: freq, isActive: freq !== 'never' }); }
    catch { /* the page already said why */ } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={initial ? T.edit : T.save}
      footer={<button type="button" disabled={busy || !name.trim()} onClick={() => void go()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{T.go}</button>}>
      <p className="rounded-2xl bg-surface-alt p-4 text-[15px] leading-6">{filtersLine(criteria, lang, locale, (x) => t(`property_types.${x}`))}</p>
      <label className="mt-5 block text-[14px] font-semibold">{T.name}<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={cn(field, 'mt-2 font-normal')} /></label>
      {initial && <label className="mt-5 block text-[14px] font-semibold">{T.city}<input value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} className={cn(field, 'mt-2 font-normal')} /></label>}
      <fieldset className="mt-6">
        <legend className="mb-2 text-[14px] font-semibold">{T.alerts}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FREQS.map((f) => {
            const [a, b] = FREQ_TEXT[lang][f];
            return <button key={f} type="button" role="radio" aria-checked={freq === f} onClick={() => setFreq(f)} className={cn('min-h-[60px] rounded-2xl border px-4 py-2.5 text-left transition-colors', freq === f ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}><span className="block text-[15px] font-semibold">{a}</span>{b && <span className="block text-[13px] text-ink-muted">{b}</span>}</button>;
          })}
        </div>
      </fieldset>
    </Sheet>
  );
}
