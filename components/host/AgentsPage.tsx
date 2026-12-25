'use client';

// People who show and list homes for others. All of them come at once (a few dozen), so the search answers as you type.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Search } from '@/components/icons';
import { Empty, Page, quietBtn, Skeleton } from '@/components/account/ui';
import { Select } from '@/components/ui/controls';
import { Person } from '@/components/property/listing/parts';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

const TEXT = {
  en: { title: 'Find an agent', sub: 'They know their city, show you around and manage homes for owners.', search: 'A name or an agency', city: 'City', all: 'All cities', homes: (n: number) => `${n} ${n === 1 ? 'home' : 'homes'} available`, none: 'No agent matches', noneSub: 'Try another name or city.', clear: 'Show everyone', failed: 'The agents didn’t load', failedSub: 'Check your connection and try again.', retry: 'Try again', more: 'Show more' },
  fr: { title: 'Trouver un agent', sub: 'Ils connaissent leur ville, vous font visiter et gèrent des logements pour les propriétaires.', search: 'Un nom ou une agence', city: 'Ville', all: 'Toutes les villes', homes: (n: number) => `${n} ${n < 2 ? 'logement disponible' : 'logements disponibles'}`, none: 'Aucun agent trouvé', noneSub: 'Essayez un autre nom ou une autre ville.', clear: 'Voir tout le monde', failed: 'Les agents n’ont pas chargé', failedSub: 'Vérifiez votre connexion et réessayez.', retry: 'Réessayer', more: 'Afficher plus' },
};
type Agent = { _id: string; name: string; profilePicture?: string; agency?: string; city?: string; activeProperties?: number };
const plain = (s?: string) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const STEP = 24;

export default function AgentsPage() {
  const { lang } = useAppText();
  const T = TEXT[lang];
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [shown, setShown] = useState(STEP);

  useEffect(() => {
    let on = true;
    setFailed(false);
    apiClient.getAgents({ page: 1, limit: 200 })
      .then((r: any) => { if (on) setAgents((r?.agents ?? []).filter((a: Agent) => a?._id && a.name).sort((a: Agent, b: Agent) => (b.activeProperties ?? 0) - (a.activeProperties ?? 0) || Number(!!b.profilePicture) - Number(!!a.profilePicture))); })
      .catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [again]);

  const cities = useMemo(() => [...new Map((agents ?? []).filter((a) => a.city?.trim()).map((a) => [plain(a.city), a.city!.trim()])).values()].sort((a, b) => a.localeCompare(b, lang)), [agents, lang]);
  const list = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return (agents ?? []).filter((a) => (!city || plain(a.city) === plain(city)) && words.every((w) => plain(`${a.name} ${a.agency ?? ''} ${a.city ?? ''}`).includes(w)));
  }, [agents, q, city]);

  return (
    <Page>
      <h1 className="text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">{T.title}</h1>
      <p className="mt-2 max-w-[560px] text-[16px] leading-6 text-ink-muted">{T.sub}</p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <label className="flex h-[52px] shrink-0 sm:flex-1 items-center gap-3 rounded-full border border-field px-5 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
          <Search className="h-5 w-5 shrink-0" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(STEP); }} placeholder={T.search} aria-label={T.search} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-faint" />
        </label>
        {cities.length > 1 && (
          <Select value={city} onChange={(e) => { setCity(e.target.value); setShown(STEP); }} aria-label={T.city} className="h-[52px] rounded-full border border-field px-5 text-[16px] sm:w-[220px]">
            <option value="">{T.all}</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        )}
      </div>

      <div className="mt-8">
        {failed ? <Empty art="wifi" title={T.failed} sub={T.failedSub} action={T.retry} onClick={() => setAgain((n) => n + 1)} />
          : !agents ? <Skeleton rows={6} height={92} />
            : !list.length ? <Empty art="search" title={T.none} sub={T.noneSub} action={T.clear} onClick={() => { setQ(''); setCity(''); }} />
              : (
                <>
                  <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
                    {list.slice(0, shown).map((a) => (
                      <li key={a._id}>
                        <Link href={`/${lang}/host/${a._id}`} className="flex h-full items-center gap-4 rounded-[24px] border border-line p-4 transition-shadow hover:shadow-card">
                          <Person name={a.name} photo={a.profilePicture} size={60} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[16px] font-semibold">{a.name}</span>
                            <span className="mt-0.5 block truncate text-[14px] text-ink-muted">{[a.agency, a.city].filter(Boolean).join(' · ') || 'Agent'}</span>
                            {!!a.activeProperties && <span className="mt-0.5 block text-[14px] font-medium">{T.homes(a.activeProperties)}</span>}
                          </span>
                          <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {list.length > shown && <div className="mt-8 flex justify-center"><button type="button" onClick={() => setShown(shown + STEP)} className={cn(quietBtn)}>{T.more}</button></div>}
                </>
              )}
      </div>
    </Page>
  );
}
