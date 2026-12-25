'use client';

// New lease: the home, the tenants, the dates and the money. It starts as a draft both sides then sign.
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, UserPlus, X } from '@/components/icons';
import { blackBtn, Empty, field, Skeleton, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { DashPage } from '@/components/dashboard/DashPage';
import { done, failed } from '@/components/feedback/notify';
import { Block, Num, Tick } from '@/components/listing-form/parts';
import { LEASE_TEXT } from '@/components/leases/words';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { evenShares, leasesApi, xaf, type Candidate } from '@/lib/leases';
import { cn } from '@/lib/utils';

const LENGTHS = [6, 12, 24];
const ADVANCE = [0, 1, 3, 6, 12];
const two = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

export default function NewLeasePage() {
  const { user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = LEASE_TEXT[lang];
  const router = useRouter();
  const uid = String(user?.id ?? user?._id ?? '');
  const [homes, setHomes] = useState<any[] | null>(null);
  const [bad, setBad] = useState(false);
  const [tries, setTries] = useState(0);
  const [home, setHome] = useState<any>(null);
  const [known, setKnown] = useState<Candidate[]>([]);
  const [tenants, setTenants] = useState<Candidate[]>([]);
  const [contact, setContact] = useState('');
  const [startIdx, setStartIdx] = useState(0);
  const [months, setMonths] = useState(12);
  const [rent, setRent] = useState(0);
  const [deposit, setDeposit] = useState(0);
  const [advance, setAdvance] = useState(0);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (!uid) return;
    let on = true;
    apiClient.getMyProperties({ limit: 100 })
      .then((r: any) => { if (on) setHomes((r?.properties ?? (Array.isArray(r) ? r : [])).filter((p: any) => p?._id && p.listingType === 'rent')); })
      .catch(() => { if (on) setBad(true); });
    leasesApi.candidates().then((c) => { if (on) setKnown(c); }).catch(() => undefined);
    return () => { on = false; };
  }, [uid, tries]);

  // The 1st of this month or of one of the next five
  const starts = useMemo(() => { const n = new Date(); return Array.from({ length: 6 }, (_, i) => new Date(n.getFullYear(), n.getMonth() + i, 1)); }, []);
  const start = starts[startIdx];
  const end = new Date(start.getFullYear(), start.getMonth() + months, 0);
  const shares = evenShares(rent, tenants.length);
  const others = known.filter((c) => !tenants.some((x) => x._id === c._id)).slice(0, 12);
  const add = (c: Candidate) => setTenants((all) => (all.some((x) => x._id === c._id) ? all : [...all, c]));

  const find = async () => {
    const v = contact.trim();
    if (!v || busy) return;
    setBusy('find');
    try { const f = await leasesApi.find(v); add({ ...f, ...(v.includes('@') ? { email: v } : { phone: v }) }); setContact(''); } catch (e) { failed(e, t('leases.find_failed'), t('leases.find_failed')); } finally { setBusy(''); }
  };
  const create = async () => {
    if (!home || !tenants.length || !rent || busy) return;
    setBusy('create');
    try {
      const lease = await leasesApi.create({
        propertyId: String(home._id), leaseStart: ymd(start), leaseEnd: ymd(end), monthlyRent: rent, ...(deposit ? { depositAmount: deposit } : {}), advanceMonths: advance,
        tenants: tenants.map((x, i) => ({ tenantUserId: x._id, tenantName: x.name, ...(x.email ? { tenantEmail: x.email } : {}), ...(x.phone ? { tenantPhone: x.phone } : {}), rentShare: shares[i] })),
      });
      done('Lease created', 'Bail créé');
      router.replace(`/dashboard/leases/${lease._id}`);
    } catch (e) { failed(e, t('leases.create_failed'), t('leases.create_failed')); setBusy(''); }
  };

  return (
    <DashPage title={t('leases.new_title')} sub={t('leases.new_sub')} narrow>
      {bad && !homes ? <Empty art="wifi" title={t('leases.load_failed')} action={t('leases.retry')} onClick={() => { setBad(false); setTries((n) => n + 1); }} />
        : !homes ? <Skeleton rows={4} height={84} />
          : !homes.length ? <Empty art="house" title={t('leases.no_rent_homes')} action={T.addHome} href="/dashboard/propertyForm" /> : (
            <>
              <Block title={t('leases.pick_home')}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup">
                  {homes.map((p) => {
                    const on = home?._id === p._id;
                    const img = p.images?.[0];
                    const photo = typeof img === 'string' ? img : img?.url;
                    return (
                      <button key={p._id} type="button" role="radio" aria-checked={on} onClick={() => { setHome(p); if (!rent && Number(p.price) > 0) setRent(Math.round(Number(p.price))); }} className={cn('flex items-center gap-3 rounded-[20px] border p-3 text-left transition-colors', on ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}>
                        {photo ? <img src={sized(photo, 140)} alt="" className="h-16 w-16 shrink-0 rounded-[14px] object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] bg-surface-alt"><ArtIcon name="house" size={36} className="text-ink-faint" /></span>}
                        <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{p.title}</span><span className="block truncate text-[14px] text-ink-muted">{[p.city, p.price ? xaf(p.price, locale) : ''].filter(Boolean).join(' · ')}</span></span>
                        {on && <Check className="mr-1 h-5 w-5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </Block>

              <Block title={t('leases.pick_tenants')}>
                {tenants.length > 0 && (
                  <ul className="mb-4 divide-y divide-line rounded-[20px] border border-line">
                    {tenants.map((x, i) => (
                      <li key={x._id} className="flex items-center gap-3 px-5 py-4">
                        <span className="min-w-0 flex-1"><span className="block truncate text-[16px] font-semibold">{x.name}</span>{rent > 0 && <span className="block text-[14px] text-ink-muted">{t('leases.share_of', { amount: xaf(shares[i], locale) })}</span>}</span>
                        <button type="button" aria-label={`${t('leases.remove_tenant')} ${x.name}`} onClick={() => setTenants((all) => all.filter((y) => y._id !== x._id))} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-hover hover:bg-line"><X className="h-4 w-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
                {others.length > 0 && <><p className="mb-2 text-[14px] text-ink-muted">{t('leases.people_you_know')}</p><div className="mb-4 flex flex-wrap gap-2">{others.map((c) => <Tick key={c._id} on={false} onClick={() => add(c)}>{c.name}{c.via ? ` · ${t(`leases.via_${c.via}`)}` : ''}</Tick>)}</div></>}
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void find(); }}>
                  <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder={t('leases.find_placeholder')} aria-label={t('leases.find_placeholder')} autoCapitalize="none" autoComplete="off" className={field} />
                  <button type="submit" disabled={!contact.trim() || !!busy} aria-label={t('leases.find')} className={cn(blackBtn, 'h-[52px] px-5')}>{busy === 'find' ? <Loader className="text-current" /> : <UserPlus className="h-5 w-5" />}<span className="hidden sm:inline">{t('leases.find')}</span></button>
                </form>
              </Block>

              <Block title={t('leases.starts')}><div className="flex flex-wrap gap-2">{starts.map((d, i) => <Tick key={i} on={i === startIdx} onClick={() => setStartIdx(i)}>{d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}</Tick>)}</div></Block>
              <Block title={t('leases.length')}>
                <div className="flex flex-wrap gap-2">{LENGTHS.map((m) => <Tick key={m} on={m === months} onClick={() => setMonths(m)}>{t('leases.months', { count: m })}</Tick>)}</div>
                <p className="mt-3 text-[14px] text-ink-muted">{t('leases.ends_on', { date: end.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
              </Block>
              <section className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2"><Num label={t('leases.monthly_rent')} unit="XAF" value={rent} onChange={setRent} /><Num label={t('leases.deposit')} unit="XAF" value={deposit} onChange={setDeposit} /></section>
              <Block title={t('leases.advance')}><div className="flex flex-wrap gap-2">{ADVANCE.map((m) => <Tick key={m} on={m === advance} onClick={() => setAdvance(m)}>{m ? t('leases.months', { count: m }) : t('leases.none')}</Tick>)}</div></Block>

              <div className="mt-10 border-t border-line pt-6">
                <button type="button" disabled={!home || !tenants.length || !rent || !!busy} onClick={() => void create()} className={cn(blackBtn, 'w-full sm:w-auto sm:px-10')}>{busy === 'create' && <Loader className="text-current" />}{t('leases.create')}</button>
                <p className="mt-3 text-[14px] leading-5 text-ink-muted">{t('leases.create_note')} {T.sure}</p>
              </div>
            </>
          )}
    </DashPage>
  );
}
