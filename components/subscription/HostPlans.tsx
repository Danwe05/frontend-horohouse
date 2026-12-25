'use client';

// Hosting plans, the same as the app (Profile → Hosting plans): my plan and when it ends,
// what I use of it, the offers (free month, founding host, inviting hosts), and each plan
// with the exact price for me from /host-plans/me. Paid with /checkout.
import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronDown, Copy, Lock, Phone } from '@/components/icons';
import { blackBtn, Empty, field, quietBtn, Skeleton, smallBtn } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { DashPage } from '@/components/dashboard/DashPage';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed as sayFailed } from '@/components/feedback/notify';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

type PlanName = 'host_free' | 'host_starter' | 'host_growth' | 'host_pro' | 'host_elite';
type Cycle = 'monthly' | 'yearly';
type Change = { kind: 'new' | 'upgrade' | 'renew' | 'downgrade'; credit: number; price: number; amount: number; startsAt: string };
type Usage = { used: number; limit: number };
type Tier = {
  maxListings: number; boostsPerMonth: number; welcomeBoost: boolean; maxScheduledMessages: number; maxCoHosts: number;
  insights: 'basic' | 'full'; insightsExport: boolean; promoCodes: boolean; smartPricingListings: number;
  aiWriterLimit: number; aiWriterPeriod: 'lifetime' | 'month'; support: 'standard' | 'priority' | 'dedicated';
  payoutHoldHours: number; badge: 'pro' | 'elite' | null;
};
interface Overview {
  plan: PlanName;
  kind: 'free' | 'paid' | 'trial' | 'founding' | 'referral';
  subscription: null | { billingCycle: string; endDate?: string };
  next: null | { plan: PlanName; startDate?: string };
  dedicatedContact?: string | null;
  usage: { listings: Usage; boosts: Usage & { welcomeLeft: boolean }; coHosts: Usage; scheduledMessages: Usage; aiWriter: Usage & { period: 'lifetime' | 'month' } };
  changes: Record<string, Record<string, Change | { error: string }>>;
  offers: {
    trial: { eligible: boolean; days: number; plans: PlanName[] };
    founding: { eligible: boolean; spotsLeft: number; reason?: string; days: number };
    referral: { code: string; rewards: number; maxRewards: number; days: number; canEnterCode: boolean };
  };
}

const ORDER: PlanName[] = ['host_free', 'host_starter', 'host_growth', 'host_pro', 'host_elite'];
// Monthly prices (yearly = 10 months), same as the app and the server
const PRICES: Record<PlanName, number> = { host_free: 0, host_starter: 8000, host_growth: 15000, host_pro: 23000, host_elite: 30000 };
// Same numbers as the server (host-plan-tiers.ts)
const TIERS: Record<PlanName, Tier> = {
  host_free: { maxListings: 5, boostsPerMonth: 0, welcomeBoost: true, maxScheduledMessages: 2, maxCoHosts: 1, insights: 'basic', insightsExport: false, promoCodes: false, smartPricingListings: 1, aiWriterLimit: 3, aiWriterPeriod: 'lifetime', support: 'standard', payoutHoldHours: 24, badge: null },
  host_starter: { maxListings: 12, boostsPerMonth: 2, welcomeBoost: false, maxScheduledMessages: 5, maxCoHosts: 2, insights: 'basic', insightsExport: false, promoCodes: true, smartPricingListings: 1, aiWriterLimit: 10, aiWriterPeriod: 'month', support: 'standard', payoutHoldHours: 24, badge: null },
  host_growth: { maxListings: 30, boostsPerMonth: 4, welcomeBoost: false, maxScheduledMessages: -1, maxCoHosts: 5, insights: 'full', insightsExport: false, promoCodes: true, smartPricingListings: 3, aiWriterLimit: -1, aiWriterPeriod: 'month', support: 'priority', payoutHoldHours: 24, badge: null },
  host_pro: { maxListings: 75, boostsPerMonth: 8, welcomeBoost: false, maxScheduledMessages: -1, maxCoHosts: 15, insights: 'full', insightsExport: false, promoCodes: true, smartPricingListings: -1, aiWriterLimit: -1, aiWriterPeriod: 'month', support: 'priority', payoutHoldHours: 12, badge: 'pro' },
  host_elite: { maxListings: -1, boostsPerMonth: -1, welcomeBoost: false, maxScheduledMessages: -1, maxCoHosts: -1, insights: 'full', insightsExport: true, promoCodes: true, smartPricingListings: -1, aiWriterLimit: -1, aiWriterPeriod: 'month', support: 'dedicated', payoutHoldHours: 12, badge: 'elite' },
};

const EN = {
  title: 'Your plan',
  sub: 'Listing and getting booked is free. Plans add tools to earn more. The 10% booking fee is the same on every plan.',
  yourPlan: 'Current plan', free: 'Free', freeForever: 'Free for as long as you host. Upgrade any time.',
  endsOn: (d: string, n: number) => `Ends on ${d} · ${n} days left`, nextPlan: (p: string, d: string) => `${p} starts on ${d}`,
  kind: { trial: 'Free month', founding: 'Founding host', referral: 'Gift month', paid: 'Active', free: '' } as Record<string, string>,
  usage: 'What you’re using', unlimited: 'Unlimited', xOfY: (u: number, l: number) => `${u} of ${l}`,
  u: { listings: 'Listings', boosts: 'Free boosts this month', cohosts: 'Co-hosts', sched: 'Automatic messages', ai: 'AI listing writer this month', aiTry: 'AI listing writer (free tries)' },
  trialTitle: (n: number) => `Try a plan free for ${n} days`, trialBody: 'No payment. When the month ends you go back to Free, and your listings stay online.',
  tryPlan: (p: string) => `Try ${p}`, trialStarted: (p: string) => `Your free month of ${p} has started`,
  foundingTitle: 'Founding hosts: Growth free for 6 months', foundingBody: (n: number) => `For the first 500 hosts on HoroHouse. ${n} places left.`,
  foundingNeed: 'Publish your first listing to claim yours.', foundingClaim: 'Claim my place', foundingDone: 'Welcome, founding host! Growth is yours for 6 months.',
  refTitle: 'Invite hosts, get free months', refBody: (n: number) => `When a host you invite publishes their first listing, you get ${n} days of Starter (or more time on your plan).`,
  copy: 'Copy my code', copied: 'Code copied', refCount: (n: number, m: number) => `${n} of ${m} free months earned`,
  refEnter: 'A host invited you? Enter their code', apply: 'Apply', refSaved: 'Thanks! Your host gets their gift when you publish your first listing.',
  plans: 'Plans', monthly: 'Monthly', yearly: 'Yearly', month: 'month', year: 'year', perMonth: (a: string) => `≈ ${a} per month`,
  current: 'Current plan', popular: 'Most popular', upgrade: (p: string) => `Upgrade to ${p}`, renew: (p: string) => `Renew ${p}`,
  switchOn: (d: string) => `Switch on ${d}`, credit: (a: string, c: string) => `You pay ${a} today: ${c} left on your plan is counted.`,
  planned: 'Your next plan is already set.', renewConfirm: (d: string) => `The new period starts on ${d}, right after your current one. Nothing is lost.`,
  switchConfirm: (d: string, p: string) => `You keep your current plan until ${d}. ${p} starts then.`,
  payNote: 'Pay with Mobile Money or card. Plans never renew on their own: we remind you before yours ends. Your listings stay online on every plan.',
  loadFailed: 'Couldn’t load plans', retry: 'Retry', error: 'Something went wrong',
  desc: { host_free: 'Everything you need to start hosting', host_starter: 'For hosts growing past their first homes', host_growth: 'Full insights and priority support', host_pro: 'AI tools and faster payouts', host_elite: 'For property managers and big teams' } as Record<PlanName, string>,
  f: {
    listings: (n: number) => (n === -1 ? 'Unlimited listings' : `Up to ${n} listings`),
    boosts: (n: number) => (n === -1 ? 'Unlimited boosts' : n > 0 ? `${n} free boosts a month` : '1 welcome boost for your first listing'),
    insights: (t: Tier): string => (t.insights === 'full' ? (t.insightsExport ? 'Full insights, with export' : 'Full insights: trends and each listing') : 'Basic insights: views, bookings, earnings'),
    smart: (n: number) => (n === -1 ? 'AI smart pricing on every listing' : `AI smart pricing on ${n} listing${n > 1 ? 's' : ''}`),
    writer: (t: Tier) => (t.aiWriterLimit === -1 ? 'Unlimited AI listing writer' : t.aiWriterPeriod === 'lifetime' ? `AI listing writer: ${t.aiWriterLimit} free tries` : `AI listing writer: ${t.aiWriterLimit} a month`),
    promo: 'Promo codes for your guests',
    cohosts: (n: number) => (n === -1 ? 'Unlimited co-hosts' : `${n} co-host${n > 1 ? 's' : ''}`),
    sched: (n: number) => (n === -1 ? 'Unlimited automatic messages' : `${n} automatic messages to guests`),
    support: (s: string): string => (s === 'dedicated' ? 'Dedicated support contact' : 'Priority support'),
    payout: (h: number) => `Payouts ${h}h after check-in`,
    badge: (b: string): string => (b === 'elite' ? '“Elite host” badge' : '“Pro host” badge'),
  },
};
const FR: typeof EN = {
  ...EN,
  title: 'Votre formule',
  sub: 'Publier et recevoir des réservations est gratuit. Les formules ajoutent des outils pour gagner plus. Les frais de 10 % par réservation sont les mêmes sur chaque formule.',
  yourPlan: 'Formule actuelle', free: 'Gratuit', freeForever: 'Gratuit tant que vous accueillez. Passez à une formule quand vous voulez.',
  endsOn: (d, n) => `Se termine le ${d} · ${n} jours restants`, nextPlan: (p, d) => `${p} commence le ${d}`,
  kind: { trial: 'Mois offert', founding: 'Hôte fondateur', referral: 'Mois cadeau', paid: 'Actif', free: '' },
  usage: 'Ce que vous utilisez', unlimited: 'Illimité', xOfY: (u, l) => `${u} sur ${l}`,
  u: { listings: 'Annonces', boosts: 'Boosts offerts ce mois-ci', cohosts: 'Co-hôtes', sched: 'Messages automatiques', ai: 'Rédacteur IA ce mois-ci', aiTry: 'Rédacteur IA (essais gratuits)' },
  trialTitle: (n) => `Essayez une formule gratuitement pendant ${n} jours`, trialBody: 'Sans paiement. À la fin du mois, vous revenez à la formule gratuite et vos annonces restent en ligne.',
  tryPlan: (p) => `Essayer ${p}`, trialStarted: (p) => `Votre mois offert de ${p} a commencé`,
  foundingTitle: 'Hôtes fondateurs : Growth offert pendant 6 mois', foundingBody: (n) => `Pour les 500 premiers hôtes de HoroHouse. Encore ${n} places.`,
  foundingNeed: 'Publiez votre première annonce pour réserver la vôtre.', foundingClaim: 'Réserver ma place', foundingDone: 'Bienvenue, hôte fondateur ! Growth est à vous pendant 6 mois.',
  refTitle: 'Invitez des hôtes, gagnez des mois offerts', refBody: (n) => `Quand un hôte que vous invitez publie sa première annonce, vous recevez ${n} jours de Starter (ou plus de temps sur votre formule).`,
  copy: 'Copier mon code', copied: 'Code copié', refCount: (n, m) => `${n} mois offerts gagnés sur ${m}`,
  refEnter: 'Un hôte vous a invité ? Entrez son code', apply: 'Valider', refSaved: 'Merci ! Votre hôte recevra son cadeau quand vous publierez votre première annonce.',
  plans: 'Formules', monthly: 'Mensuel', yearly: 'Annuel', month: 'mois', year: 'an', perMonth: (a) => `≈ ${a} par mois`,
  current: 'Formule actuelle', popular: 'Le plus choisi', upgrade: (p) => `Passer à ${p}`, renew: (p) => `Renouveler ${p}`,
  switchOn: (d) => `Changer le ${d}`, credit: (a, c) => `Vous payez ${a} aujourd’hui : les ${c} restants sur votre formule sont déduits.`,
  planned: 'Votre prochaine formule est déjà prévue.', renewConfirm: (d) => `La nouvelle période commence le ${d}, juste après l’actuelle. Rien n’est perdu.`,
  switchConfirm: (d, p) => `Vous gardez votre formule actuelle jusqu’au ${d}. ${p} commence ensuite.`,
  payNote: 'Payez par Mobile Money ou par carte. Les formules ne se renouvellent jamais tout seuls : nous vous prévenons avant la fin. Vos annonces restent en ligne sur chaque formule.',
  loadFailed: 'Impossible de charger les formules', retry: 'Réessayer', error: 'Une erreur est survenue',
  desc: { host_free: 'Tout ce qu’il faut pour commencer', host_starter: 'Pour les hôtes qui dépassent leurs premiers logements', host_growth: 'Statistiques complètes et support prioritaire', host_pro: 'Outils IA et paiements plus rapides', host_elite: 'Pour les gestionnaires et les grandes équipes' },
  f: {
    listings: (n) => (n === -1 ? 'Annonces illimitées' : `Jusqu’à ${n} annonces`),
    boosts: (n) => (n === -1 ? 'Boosts illimités' : n > 0 ? `${n} boosts offerts par mois` : '1 boost de bienvenue pour votre première annonce'),
    insights: (t) => (t.insights === 'full' ? (t.insightsExport ? 'Statistiques complètes, avec export' : 'Statistiques complètes : tendances et chaque annonce') : 'Statistiques de base : vues, réservations, revenus'),
    smart: (n) => (n === -1 ? 'Prix intelligents IA sur toutes les annonces' : `Prix intelligents IA sur ${n} annonce${n > 1 ? 's' : ''}`),
    writer: (t) => (t.aiWriterLimit === -1 ? 'Rédacteur IA illimité' : t.aiWriterPeriod === 'lifetime' ? `Rédacteur IA : ${t.aiWriterLimit} essais gratuits` : `Rédacteur IA : ${t.aiWriterLimit} par mois`),
    promo: 'Codes promo pour vos voyageurs',
    cohosts: (n) => (n === -1 ? 'Co-hôtes illimités' : `${n} co-hôte${n > 1 ? 's' : ''}`),
    sched: (n) => (n === -1 ? 'Messages automatiques illimités' : `${n} messages automatiques aux voyageurs`),
    support: (s) => (s === 'dedicated' ? 'Contact de support dédié' : 'Support prioritaire'),
    payout: (h) => `Paiements ${h} h après l’arrivée`,
    badge: (b) => (b === 'elite' ? 'Badge « Hôte Elite »' : 'Badge « Hôte Pro »'),
  },
};

const planName = (p: string, T: typeof EN) => (({ host_free: T.free, host_starter: 'Starter', host_growth: 'Growth', host_pro: 'Pro', host_elite: 'Elite' } as Record<string, string>)[p] ?? p);

function planLines(t: Tier, T: typeof EN): string[] {
  const l = [T.f.listings(t.maxListings), T.f.boosts(t.boostsPerMonth), T.f.insights(t), T.f.smart(t.smartPricingListings), T.f.writer(t)];
  if (t.promoCodes) l.push(T.f.promo);
  l.push(T.f.cohosts(t.maxCoHosts), T.f.sched(t.maxScheduledMessages));
  if (t.support !== 'standard') l.push(T.f.support(t.support));
  if (t.payoutHoldHours < 24) l.push(T.f.payout(t.payoutHoldHours));
  if (t.badge) l.push(T.f.badge(t.badge));
  return l;
}

const unwrap = (r: any) => r?.data ?? r;

export default function HostPlans() {
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const T = language === 'fr' ? FR : EN;
  const { t } = useAppText();
  const [compare, setCompare] = useState(false);
  const dateFmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [cycle, setCycle] = useState<Cycle>('monthly');
  const [busy, setBusy] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [buying, setBuying] = useState<{ plan: PlanName; change: Change } | null>(null);

  const load = useCallback(async () => {
    try {
      const d: Overview = unwrap(await apiClient.request({ method: 'GET', url: '/host-plans/me' }));
      setData(d);
      setFailed(false);
      if (d.subscription?.billingCycle === 'yearly') setCycle('yearly');
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const run = async (key: string, url: string, body: any, en: string, fr: string) => {
    setBusy(key);
    try { await apiClient.request({ method: 'POST', url, data: body }); done(en, fr); await load(); } catch (e) { sayFailed(e); } finally { setBusy(null); }
  };

  const choose = async (plan: PlanName, change: Change) => {
    if (change.kind === 'renew' || change.kind === 'downgrade') {
      const when = dateFmt(change.startsAt);
      const msg = change.kind === 'renew' ? T.renewConfirm(when) : T.switchConfirm(when, planName(plan, T));
      const name = planName(plan, T);
      if (!(await confirmAction({ title: t(change.kind === 'renew' ? 'plans.renew_title' : 'plans.switch_title', { plan: name }), body: msg, yes: t('plans.continue_pay') }))) return;
    }
    setBuying({ plan, change });
  };

  if (!data) return <DashPage title={T.title} sub={T.sub}>{failed ? <Empty art="wifi" title={T.loadFailed} action={T.retry} onClick={() => void load()} /> : <Skeleton rows={3} height={190} />}</DashPage>;

  const sub = data.subscription;
  const daysLeft = sub?.endDate ? Math.max(0, Math.ceil((new Date(sub.endDate).getTime() - Date.now()) / 86_400_000)) : null;
  const u = data.usage;
  const usageRows = [
    { key: 'listings', label: T.u.listings, ...u.listings },
    { key: 'boosts', label: T.u.boosts, used: u.boosts.limit === 0 ? (u.boosts.welcomeLeft ? 0 : 1) : u.boosts.used, limit: u.boosts.limit === 0 ? 1 : u.boosts.limit },
    { key: 'cohosts', label: T.u.cohosts, ...u.coHosts },
    { key: 'sched', label: T.u.sched, ...u.scheduledMessages },
    { key: 'ai', label: u.aiWriter.period === 'lifetime' ? T.u.aiTry : T.u.ai, used: u.aiWriter.used, limit: u.aiWriter.limit },
  ];
  const offer = data.offers;
  const currentChange = data.changes[data.plan]?.[cycle];

  const offerBox = 'flex flex-col rounded-[24px] bg-surface-alt p-6';
  const small = (dark: boolean) => cn(dark ? blackBtn : quietBtn, 'h-11 px-5', !dark && 'bg-white hover:bg-line');
  const all = (n: number) => (n === -1 ? T.unlimited : String(n));
  // The app's table: a row for each thing, a column for each plan
  const table: [string, (t: Tier, p: PlanName) => string][] = [
    [t('plans.c_price'), (_, p) => (PRICES[p] ? formatMoney(PRICES[p]) : T.free)],
    [t('plans.c_listings'), (x) => all(x.maxListings)],
    [t('plans.c_boosts'), (x) => (x.boostsPerMonth ? all(x.boostsPerMonth) : t('plans.c_welcome'))],
    [t('plans.c_insights'), (x) => (x.insightsExport ? t('plans.c_full_export') : x.insights === 'full' ? t('plans.c_full') : t('plans.c_basic'))],
    [t('plans.c_smart'), (x) => (x.smartPricingListings === -1 ? t('plans.c_all') : String(x.smartPricingListings))],
    [t('plans.c_writer'), (x) => (x.aiWriterLimit === -1 ? T.unlimited : x.aiWriterPeriod === 'month' ? t('plans.c_per_month', { n: x.aiWriterLimit }) : String(x.aiWriterLimit))],
    [t('plans.c_promo'), (x) => (x.promoCodes ? '✓' : '–')],
    [t('plans.c_cohosts'), (x) => all(x.maxCoHosts)],
    [t('plans.c_scheduled'), (x) => all(x.maxScheduledMessages)],
    [t('plans.c_support'), (x) => t(x.support === 'dedicated' ? 'plans.c_dedicated' : x.support === 'priority' ? 'plans.c_priority' : 'plans.c_standard')],
    [t('plans.c_payout'), (x) => `${x.payoutHoldHours} h`],
  ];
  const offerHead = (art: ArtName, title: string, body: string) => <><ArtIcon name={art} size={56} /><h3 className="mt-3 text-[18px] font-bold leading-snug tracking-[-0.01em]">{title}</h3><p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{body}</p></>;

  return (
    <DashPage title={T.title} sub={T.sub}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-[24px] border border-line p-6">
          <div className="flex items-center gap-4">
            <ArtIcon name="trophy" size={64} />
            <div className="min-w-0 flex-1"><p className="text-[14px] text-ink-muted">{T.yourPlan}</p><p className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{planName(data.plan, T)}</p></div>
            {sub && T.kind[data.kind] && <span className={cn('rounded-full px-3 py-1.5 text-[13px] font-semibold', data.kind === 'paid' ? 'bg-[#EAF6EE] text-[#0B7A37]' : 'bg-surface-hover')}>{T.kind[data.kind]}</span>}
          </div>
          <p className={cn('mt-4 text-[15px] leading-6', daysLeft !== null && daysLeft <= 7 ? 'font-semibold text-[#B25E02]' : 'text-ink-muted')}>{sub?.endDate ? T.endsOn(dateFmt(sub.endDate), daysLeft ?? 0) : T.freeForever}</p>
          {data.next && <p className="mt-1 text-[15px] text-ink-muted">{T.nextPlan(planName(data.next.plan, T), dateFmt(data.next.startDate))}</p>}
          <div className="mt-5 flex flex-wrap gap-2 empty:hidden">
            {sub && data.plan !== 'host_free' && !data.next && currentChange && !('error' in currentChange) && <button type="button" onClick={() => void choose(data.plan, currentChange as Change)} className={smallBtn}>{data.kind === 'paid' ? T.renew(planName(data.plan, T)) : t('plans.keep_btn', { plan: planName(data.plan, T) })}</button>}
            {data.dedicatedContact && <a href={`tel:${data.dedicatedContact}`} className={smallBtn}><Phone className="h-4 w-4" />{t('plans.dedicated_call')}</a>}
          </div>
        </section>

        <section className="rounded-[24px] border border-line p-6">
          <h2 className="mb-4 text-[18px] font-bold">{T.usage}</h2>
          <div className="space-y-4">
            {usageRows.map((r) => {
              const unl = r.limit === -1;
              const pct = unl ? 12 : r.limit > 0 ? Math.min(100, (r.used / r.limit) * 100) : 0;
              const full = !unl && r.limit > 0 && r.used >= r.limit;
              return (
                <div key={r.key}>
                  <div className="flex justify-between gap-4 text-[15px]"><span>{r.label}</span><span className={cn('shrink-0 font-semibold', full && 'text-[#B25E02]')}>{unl ? T.unlimited : T.xOfY(r.used, r.limit)}</span></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className={cn('h-full rounded-full', full ? 'bg-[#E0912F]' : 'bg-ink')} style={{ width: `${Math.max(pct, r.used > 0 || unl ? 4 : 0)}%` }} /></div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        {offer.trial.eligible && (
          <section className={offerBox}>
            {offerHead('gift', T.trialTitle(offer.trial.days), T.trialBody)}
            <div className="mt-auto flex flex-wrap gap-2 pt-5">{offer.trial.plans.map((p) => <button key={p} type="button" disabled={!!busy} onClick={() => void run(`trial-${p}`, '/host-plans/trial', { planName: p }, EN.trialStarted(planName(p, EN)), FR.trialStarted(planName(p, FR)))} className={small(p === 'host_growth')}>{busy === `trial-${p}` && <Loader className="text-current" />}{T.tryPlan(planName(p, T))}</button>)}</div>
          </section>
        )}
        {(offer.founding.eligible || offer.founding.reason === 'no_listing') && (
          <section className={offerBox}>
            {offerHead('laurel', T.foundingTitle, `${T.foundingBody(offer.founding.spotsLeft)}${offer.founding.reason === 'no_listing' ? ` ${T.foundingNeed}` : ''}`)}
            {offer.founding.eligible && <div className="mt-auto pt-5"><button type="button" disabled={!!busy} onClick={() => void run('founding', '/host-plans/founding', {}, EN.foundingDone, FR.foundingDone)} className={small(true)}>{busy === 'founding' && <Loader className="text-current" />}{T.foundingClaim}</button></div>}
          </section>
        )}
        <section className={offerBox}>
          {offerHead('people', T.refTitle, T.refBody(offer.referral.days))}
          <div className="mt-auto pt-5">
            <div className="flex gap-2"><code className="flex h-11 min-w-0 flex-1 items-center rounded-full bg-white px-5 font-semibold">{offer.referral.code}</code><button type="button" onClick={() => { navigator.clipboard?.writeText(offer.referral.code).then(() => done(EN.copied, FR.copied)).catch(sayFailed); }} aria-label={T.copy} className={cn(small(true), 'px-4')}><Copy className="h-4 w-4" /></button></div>
            <p className="mt-2 text-[14px] text-ink-muted">{T.refCount(offer.referral.rewards, offer.referral.maxRewards)}</p>
            {offer.referral.canEnterCode && (
              <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (code.length >= 8 && !busy) void run('ref', '/host-plans/referral', { code }, EN.refSaved, FR.refSaved); }}>
                <label className="text-[14px] font-semibold" htmlFor="ref-code">{T.refEnter}</label>
                <div className="mt-1.5 flex gap-2"><input id="ref-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))} placeholder="HOST1A2B3C" className={cn(field, 'h-11 min-w-0 flex-1')} /><button type="submit" disabled={code.length < 8 || !!busy} className={small(true)}>{busy === 'ref' && <Loader className="text-current" />}{T.apply}</button></div>
              </form>
            )}
          </div>
        </section>
      </div>

      <div className="mb-5 mt-12 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-[24px] font-bold tracking-[-0.02em]">{T.plans}</h2>
        <div className="inline-flex rounded-full bg-surface-hover p-1" role="tablist">
          {(['monthly', 'yearly'] as Cycle[]).map((c) => <button key={c} type="button" role="tab" aria-selected={cycle === c} onClick={() => setCycle(c)} className={cn('h-10 rounded-full px-5 text-[14px] font-semibold', cycle === c ? 'bg-white shadow-soft' : 'text-ink-muted')}>{c === 'monthly' ? T.monthly : T.yearly}{c === 'yearly' && <span className="ml-1.5 text-[#0B7A37]">−17%</span>}</button>)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ORDER.map((p) => {
          const isCurrent = p === data.plan;
          const isFree = p === 'host_free';
          const ch = data.changes[p]?.[cycle];
          const change = ch && !('error' in ch) ? (ch as Change) : null;
          const price = cycle === 'yearly' ? PRICES[p] * 10 : PRICES[p];
          const popular = p === 'host_growth' && !isCurrent;
          const name = planName(p, T);
          const cta = !change ? null : change.kind === 'upgrade' || change.kind === 'new' ? T.upgrade(name) : change.kind === 'renew' ? T.renew(name) : T.switchOn(dateFmt(change.startsAt));
          return (
            <section key={p} className={cn('flex flex-col rounded-[24px] border p-6', popular || isCurrent ? 'border-ink ring-1 ring-ink' : 'border-line-strong')}>
              <div className="flex items-center justify-between gap-3"><h3 className="text-[21px] font-bold tracking-[-0.02em]">{name}</h3>{(popular || isCurrent) && <span className={cn('rounded-full px-3 py-1 text-[13px] font-semibold', isCurrent ? 'bg-[#EAF6EE] text-[#0B7A37]' : 'bg-ink text-white')}>{isCurrent ? T.current : T.popular}</span>}</div>
              <p className="mt-1 text-[15px] leading-6 text-ink-muted">{T.desc[p]}</p>
              <p className="mt-4"><span className="text-[28px] font-bold tracking-[-0.02em]">{isFree ? T.free : formatMoney(price)}</span>{!isFree && <span className="text-[15px] text-ink-muted"> / {cycle === 'monthly' ? T.month : T.year}</span>}</p>
              {!isFree && cycle === 'yearly' && <p className="text-[14px] text-ink-muted">{T.perMonth(formatMoney(price / 12))}</p>}
              {change?.kind === 'upgrade' && change.credit > 0 && <p className="mt-2 text-[14px] leading-5 text-[#0B7A37]">{T.credit(formatMoney(change.amount), formatMoney(change.credit))}</p>}
              <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-5">{planLines(TIERS[p], T).map((l) => <li key={l} className="flex gap-2.5 text-[15px] leading-[22px]"><Check className="mt-1 h-4 w-4 shrink-0" />{l}</li>)}</ul>
              {!isFree && !!cta && !(isCurrent && change?.kind === 'renew' && !!data.next) && <button type="button" onClick={() => { if (change) void choose(p, change); }} className={cn(popular ? blackBtn : quietBtn, 'mt-6 w-full')}>{cta}</button>}
              {!isFree && !change && ch && 'error' in ch && ch.error === 'PLAN_ALREADY_PLANNED' && <p className="mt-4 text-[14px] text-ink-muted">{T.planned}</p>}
            </section>
          );
        })}
      </div>

      <button type="button" aria-expanded={compare} onClick={() => setCompare((v) => !v)} className={cn(smallBtn, 'mt-6')}>{compare ? t('plans.hide_compare') : t('plans.compare')}<ChevronDown className={cn('h-4 w-4 transition-transform', compare && 'rotate-180')} /></button>
      {compare && (
        <div className="mt-4 overflow-x-auto rounded-[24px] border border-line">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead><tr className="border-b border-line"><td className="p-4" />{ORDER.map((p) => <th key={p} scope="col" className={cn('p-4 font-bold', p === data.plan && 'bg-surface-alt')}>{planName(p, T)}</th>)}</tr></thead>
            <tbody>{table.map(([k, v]) => <tr key={k} className="border-b border-line last:border-0"><th scope="row" className="p-4 font-medium text-ink-muted">{k}</th>{ORDER.map((p) => <td key={p} className={cn('p-4 font-semibold', p === data.plan && 'bg-surface-alt')}>{v(TIERS[p], p)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}

      <p className="flex items-start gap-2 text-[14px] text-ink-muted mt-8 max-w-2xl"><Lock className="w-4 h-4 mt-0.5 shrink-0" />{T.payNote}</p>

      {buying && (
        <CheckoutModal
          open={!!buying}
          onClose={() => { setBuying(null); void load(); }}
          onPaid={() => { void load(); }}
          amount={buying.change.amount}
          label={`${planName(buying.plan, T)} · ${cycle === 'monthly' ? T.monthly : T.yearly}`}
          target={{ purpose: 'subscription', planName: buying.plan, billingCycle: cycle }}
        />
      )}
    </DashPage>
  );
}
