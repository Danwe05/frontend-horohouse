'use client';

// Single items: search, category and sort.
import { Select } from '@/components/ui/controls';
import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from '@/components/icons';
import { Empty } from '@/components/account/ui';
import { EssShell, Failed, ItemTile, Spinner, useCity, useEss } from '@/components/essentials/EssUI';
import { CATEGORIES, essentialsApi, type Category, type ItemCard } from '@/lib/essentials';
import { cn } from '@/lib/utils';

function ItemsInner() {
  const params = useSearchParams();
  const { locale, T, base } = useEss();
  const [city, , ready] = useCity();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState(params.get('category') ?? '');
  const [sort, setSort] = useState('price');
  const [items, setItems] = useState<ItemCard[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    essentialsApi.items({ city, q: q.trim() || undefined, category: category || undefined, sort: sort || undefined })
      .then((r) => setItems(Array.isArray(r?.items) ? r.items : []))
      .catch(() => setFailed(true));
  }, [city, q, category, sort]);
  useEffect(() => {
    if (!ready) return;
    const h = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(h);
  }, [ready, load, q]);

  const sorts = [['price', locale === 'fr' ? 'Prix le plus bas' : 'Lowest price'], ['rating', locale === 'fr' ? 'Mieux notés' : 'Best rated'], ['fast', locale === 'fr' ? 'Les plus rapides' : 'Fastest']];
  return (
    <EssShell title={category ? T.cat[category as keyof typeof T.cat] ?? T.title : T.title} back={base}>
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search}
            className="w-full h-12 pl-11 pr-4 rounded-full border border-line text-[15px] outline-none focus:border-ink focus:ring-1 focus:ring-ink" />
        </div>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="h-12 px-4 rounded-full border border-line bg-white text-[15px]">
          {sorts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
      </div>
      <div className="flex flex-wrap gap-2 mb-8">
        {['', ...CATEGORIES].map((c) => (
          <button key={c || 'all'} onClick={() => setCategory(c)}
            className={cn('h-10 px-4 rounded-full border text-[14px] font-medium', category === c ? 'bg-ink text-white border-ink' : 'border-line hover:border-ink')}>
            {c ? T.cat[c as Category] : T.seeAll}
          </button>
        ))}
      </div>
      {failed ? <Failed onRetry={load} /> : !items ? <Spinner /> : !items.length ? (
        <Empty art="search" title={locale === 'fr' ? 'Aucun article trouvé' : 'No items found'} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">{items.map((i) => <ItemTile key={i._id} item={i} />)}</div>
      )}
    </EssShell>
  );
}

export default function ItemsPage() {
  return <Suspense fallback={null}><ItemsInner /></Suspense>;
}
