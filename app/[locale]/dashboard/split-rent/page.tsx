'use client';

// Share a rent between people living together, and the rent you still have to pay.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { smallBtn, Toggle, useSignedIn } from '@/components/account/ui';
import { DashPage } from '@/components/dashboard/DashPage';
import { Counter, Num } from '@/components/listing-form/parts';
import { RentRow } from '@/components/leases/RentRow';
import { useAppText } from '@/lib/app-text';
import { evenShares, leasesApi, leftOf, monthOf, xaf, type RentCycle } from '@/lib/leases';
import { idOf } from '@/lib/viewings';

const TEXT = {
  en: { title: 'Split the rent', sub: 'See what each person pays when you live together.', total: 'Rent for the whole home', people: 'People', own: 'Different shares', ownSub: 'Someone has a bigger room? Give each person their percentage.', person: 'Person {n}', each: 'Each person pays', sum: 'The shares add up to {n}%. They must make 100%.', mine: 'Your rent', see: 'See the lease', hint: 'Enter the rent to see each share.' },
  fr: { title: 'Partager le loyer', sub: 'Voyez ce que chacun paie quand vous vivez à plusieurs.', total: 'Loyer du logement entier', people: 'Personnes', own: 'Parts différentes', ownSub: 'Quelqu’un a une plus grande chambre ? Donnez à chacun son pourcentage.', person: 'Personne {n}', each: 'Chacun paie', sum: 'Les parts font {n} %. Elles doivent faire 100 %.', mine: 'Votre loyer', see: 'Voir le bail', hint: 'Entrez le loyer pour voir la part de chacun.' },
};

export default function SplitRentPage() {
  const { user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const uid = String(user?.id ?? user?._id ?? '');
  const [total, setTotal] = useState(0);
  const [people, setPeople] = useState(2);
  const [own, setOwn] = useState(false);
  const [parts, setParts] = useState<number[]>([50, 50]);
  const [rent, setRent] = useState<RentCycle[]>([]);
  useEffect(() => {
    if (!uid) return;
    let on = true;
    leasesApi.myRent().then((c) => { if (on) setRent(c); }).catch(() => undefined);
    return () => { on = false; };
  }, [uid]);

  const sum = parts.reduce((a, b) => a + b, 0);
  const shares = (() => {
    if (!own) return evenShares(total, people);
    const s = parts.map((p) => Math.floor((total * p) / 100));
    s[0] += total - s.reduce((a, b) => a + b, 0);
    return s;
  })();
  const count = (n: number) => { setPeople(n); setParts(evenShares(100, n)); };
  const mine = rent.flatMap((c) => c.tenantShares.filter((s) => idOf(s.tenantUserId) === uid && leftOf(s) > 0).map((s) => ({ c, s })));

  return (
    <DashPage title={T.title} sub={T.sub} narrow>
      {mine.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 text-[20px] font-bold tracking-[-0.02em]">{T.mine}</h2>
          <div className="divide-y divide-line rounded-[24px] border border-line">
            {mine.map(({ c, s }) => <RentRow key={c._id} share={s} title={[monthOf(c.cycleStart, locale), c.propertyId?.title].filter(Boolean).join(' · ')}><Link href={`/dashboard/leases/${idOf(c.leaseId)}`} className={smallBtn}>{T.see}</Link></RentRow>)}
          </div>
        </section>
      )}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div>
          <Num label={T.total} unit="XAF" value={total} onChange={setTotal} />
          <div className="mt-3">
            <Counter label={T.people} value={people} min={2} max={10} onChange={count} />
            <div className="flex items-center gap-4 border-b border-line py-4"><span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{T.own}</span><span className="block text-[14px] leading-5 text-ink-muted">{T.ownSub}</span></span><Toggle on={own} onChange={setOwn} label={T.own} /></div>
          </div>
          {own && <div className="mt-4 grid grid-cols-2 gap-3">{parts.map((p, i) => <Num key={i} label={T.person.replace('{n}', String(i + 1))} unit="%" max={100} value={p} onChange={(v) => setParts((all) => all.map((x, j) => (j === i ? v : x)))} />)}</div>}
        </div>
        <section aria-live="polite" className="self-start rounded-[24px] bg-surface-alt p-6">
          <h2 className="text-[18px] font-bold">{T.each}</h2>
          {!total ? <p className="mt-2 text-[15px] text-ink-muted">{T.hint}</p>
            : own && sum !== 100 ? <p className="mt-2 text-[15px] font-medium text-destructive">{T.sum.replace('{n}', String(sum))}</p>
              : <dl className="mt-3 divide-y divide-line">{shares.map((s, i) => <div key={i} className="flex justify-between py-3 text-[16px]"><dt className="text-ink-muted">{T.person.replace('{n}', String(i + 1))}</dt><dd className="font-bold">{xaf(s, locale)}</dd></div>)}<div className="flex justify-between pt-3 text-[16px]"><dt className="font-semibold">{t('reserve.total')}</dt><dd className="font-bold">{xaf(total, locale)}</dd></div></dl>}
        </section>
      </div>
    </DashPage>
  );
}
