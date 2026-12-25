'use client';

// The app's command centre: what waits for the admin, the key numbers, and every tool.
import { useEffect, useState } from 'react';
import { LinkItem, List } from '@/components/account/ui';
import type { IconName } from '@/components/brand/ArtIcon';
import { useTeamAccess, type TeamArea } from '@/components/admin/AdminShell';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import ListingsMap from '@/components/admin/map/ListingsMap';
import { Section, Tile } from './parts';

type Row = { art: IconName; title: string; sub: string; href: string; area?: TeamArea };

export default function AdminHome() {
  const { t, lang, locale } = useAppText();
  const fr = lang === 'fr';
  const { formatMoney } = useCurrency();
  const { can } = useTeamAccess();
  // A number that didn't load stays a dash: never a false zero
  const [k, setK] = useState<Record<string, number | undefined> | null>(null);
  useEffect(() => {
    let live = true;
    const get = (url: string) => (apiClient.request({ method: 'GET', url }) as Promise<any>).then((r) => r?.data ?? r).catch(() => null);
    void Promise.all([get('/users/stats'), get('/analytics/admin/kpis'), get('/properties/admin/all?limit=1&approvalStatus=approved'), get('/admin/review/summary')]).then(([users, kpis, props, sum]) => {
      if (live) setK({
        users: users?.total, homes: props?.total, volume: kpis?.grossRevenue, review: sum?.paymentsToReview, commission: sum?.platformCommission,
        pending: users || sum ? (users?.pendingHostVerifications ?? 0) + (sum?.pendingIdentities ?? 0) : undefined,
      });
    });
    return () => { live = false; };
  }, []);
  const num = (x?: number) => (x == null ? '–' : x.toLocaleString(locale));
  const money = (x?: number) => (x == null ? '–' : formatMoney(x));
  const waiting = (k?.review ?? 0) + (k?.pending ?? 0);

  const cases: Row[] = [
    { art: 'shield', title: t('booking_issues.admin_title'), sub: t('booking_issues.admin_desc'), href: '/dashboard/admin/issues', area: 'issues' },
    { art: 'flag', title: t('report_listing.admin_title'), sub: t('report_listing.admin_desc'), href: '/dashboard/admin/reports' },
    { art: 'cap', title: t('admin_students.title'), sub: t('admin_students.desc'), href: '/dashboard/admin/students' },
    { art: 'trophy', title: t('admin_scholarships.title'), sub: t('admin_scholarships.desc'), href: '/dashboard/admin/scholarships', area: 'content' },
    { art: 'gift', title: t('admin_ess.title'), sub: t('admin_ess.desc'), href: '/dashboard/admin/essentials', area: 'essentials' },
    { art: 'globe', title: t('admin_languages.title'), sub: t('admin_languages.desc'), href: '/dashboard/admin/languages', area: 'content' },
  ];
  const tools: Row[] = [
    { art: 'coins', title: fr ? 'Retraits à envoyer' : 'Withdrawals to send', sub: fr ? 'Les retraits des hôtes à envoyer à la main, puis à marquer envoyés.' : 'Hosts’ withdrawals to send by hand, then mark sent.', href: '/dashboard/admin/withdrawals', area: 'finance_view' },
    { art: 'headset', title: t('team.support_inbox'), sub: t('team.support_inbox_desc'), href: '/dashboard/admin/support', area: 'support' },
    { art: 'people', title: t('team.title'), sub: t('team.desc'), href: '/dashboard/admin/team' },
    { art: 'key', title: t('for_host.title'), sub: t('for_host.desc'), href: '/dashboard/admin/publish-for-host', area: 'publish_for_host' },
    { art: 'bell', title: t('admin.mod_notifications'), sub: t('admin.mod_notifications_desc'), href: '/dashboard/admin/notifications', area: 'notifications' },
  ];
  const rows = (l: Row[]) => l.filter((x) => !x.area || can(x.area)).map((x) => <LinkItem key={x.href} art={x.art} title={x.title} sub={x.sub} href={x.href} />);

  return (
    <>
      <h1 className="text-[28px] font-bold tracking-[-0.03em] md:text-[34px]">{t('admin.command_center')}</h1>
      <p className="mt-2 flex items-center gap-2 text-[15px] text-ink-muted">
        <span className={cn('h-2.5 w-2.5 rounded-full', !k ? 'bg-line-strong' : waiting ? 'bg-destructive' : 'bg-[#008A05]')} />
        {!k ? t('admin.loading') : waiting ? t('admin.needs_you', { count: waiting }) : t('admin.all_clear')}
      </p>
      <Section title={t('admin.overview')} className="mt-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          <Tile art="bell" label={t('admin.kpi_payments_review')} value={num(k?.review)} alert={!!k?.review} href="/dashboard/admin/finances" />
          <Tile art="idcard" label={t('admin.kpi_pending_verifications')} value={num(k?.pending)} alert={!!k?.pending} href="/dashboard/admin/identities" />
          <Tile art="people" label={t('admin.kpi_total_users')} value={num(k?.users)} href="/dashboard/admin/users" />
          <Tile art="house" label={t('admin.kpi_active_properties')} value={num(k?.homes)} href="/dashboard/admin/properties" />
          <Tile art="coins" label={t('admin.kpi_commission')} value={money(k?.commission)} href="/dashboard/admin/finances" />
          <Tile art="chart" label={t('admin.kpi_booking_volume')} value={money(k?.volume)} href="/dashboard/analytics" />
        </div>
      </Section>
      <ListingsMap />
      <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <List title={t('admin.group_cases')}>{rows(cases)}</List>
        <List title={t('admin.group_tools')} className="mt-0">{rows(tools)}</List>
      </div>
    </>
  );
}
