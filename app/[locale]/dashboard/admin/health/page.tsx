'use client';

// Is everything running? The server, the database, live messages and the recommendations.
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Body, Facts, Tag, askForm, card, soft, useLoad, useTx, type Tone } from '@/components/admin/kit';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { done } from '@/components/feedback/notify';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

export default function AdminHealthPage() {
  const { tx, time, locale } = useTx();
  const h = useLoad(async () => {
    const start = performance.now();
    const r: any = await apiClient.getHealthStatus();
    return { ms: Math.round(performance.now() - start), at: new Date().toISOString(), ...(r?.system ? r : r?.data) };
  });
  const ml = useLoad(async () => { const r: any = await apiClient.getMLStatus(); return r?.data ?? r; });
  const again = h.reload; const mlAgain = ml.reload;
  const [auto, setAuto] = useState(0);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) { again(); setAuto((n) => n + 1); } }, 30_000); return () => clearInterval(t); }, [again]);
  useEffect(() => { if (auto && auto % 4 === 0) mlAgain(); }, [auto, mlAgain]);

  const d = h.data; const s = d?.system;
  const memory = parseFloat(s?.memory?.usagePercent ?? '0') || 0;
  const load = s?.cpus ? Math.min(100, Math.round(((s.loadAvg?.[0] ?? 0) / s.cpus) * 100)) : 0;
  const up = (sec = 0) => { const days = Math.floor(sec / 86400); const hrs = Math.floor((sec % 86400) / 3600); return days ? tx(`${days} d ${hrs} h`, `${days} j ${hrs} h`) : `${hrs} h ${Math.floor((sec % 3600) / 60)} min`; };
  const on = !h.bad && !!d;
  const smart = ml.data?.flaskService?.healthy;
  const parts: [ArtName, string, string, Tone, string][] = [
    ['globe', tx('Server', 'Serveur'), on ? tx('Running', 'En marche') : tx('No answer', 'Pas de réponse'), on ? 'good' : 'bad', d ? tx(`answered in ${d.ms.toLocaleString(locale)} ms`, `réponse en ${d.ms.toLocaleString(locale)} ms`) : ''],
    ['box', tx('Database', 'Base de données'), on && d.database?.status === 'connected' ? tx('Connected', 'Connectée') : tx('Not connected', 'Non connectée'), on && d.database?.status === 'connected' ? 'good' : 'bad', tx('listings, bookings, messages', 'annonces, réservations, messages')],
    ['target', tx('Recommendations', 'Recommandations'), ml.bad ? tx('Unknown', 'Inconnu') : !ml.ready ? '…' : smart ? tx('Running', 'En marche') : tx('Off', 'Arrêtées'), ml.ready && !ml.bad ? (smart ? 'good' : 'wait') : 'plain', tx('homes suggested to each person', 'logements proposés à chacun')],
  ];
  const train = () => askForm({
    title: tx('Update the recommendations?', 'Mettre à jour les recommandations ?'), yes: tx('Update', 'Mettre à jour'), fields: [],
    body: tx('The server learns again from recent visits. It is heavy work and can slow the site for a few minutes.', 'Le serveur réapprend à partir des visites récentes. C’est un gros travail qui peut ralentir le site quelques minutes.'),
    run: async () => { await apiClient.trainMLModel(false); done('Update started', 'Mise à jour lancée'); ml.reload(); },
  });
  const Gauge = ({ label, value, sub }: { label: string; value: number; sub: string }) => (
    <div className={card}><p className="text-[15px] font-semibold">{label}</p><p className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.02em]">{Math.round(value)} %</p>
      <div className="my-2 h-1.5 overflow-hidden rounded-full bg-line"><div className={cn('h-full rounded-full transition-[width] duration-500', value >= 90 ? 'bg-destructive' : 'bg-ink')} style={{ width: `${Math.min(100, value)}%` }} /></div><p className="text-[14px] text-ink-muted">{sub}</p></div>
  );

  return (
    <AdminShell title={tx('System health', 'État du système')} sub={d ? tx(`Checked ${time(d.at)}. Refreshes every 30 seconds.`, `Vérifié le ${time(d.at)}. Actualisé toutes les 30 secondes.`) : undefined} ownerOnly
      actions={<button type="button" onClick={() => { h.reload(); ml.reload(); }} className={soft}>{tx('Check now', 'Vérifier')}</button>}>
      <Body of={h} rows={3} height={120}>
        {h.bad && <p className="mb-5 rounded-[20px] bg-[#FDF0EE] p-4 text-[15px] font-semibold text-destructive">{tx('The last check got no answer from the server. The numbers below are older.', 'La dernière vérification n’a pas eu de réponse du serveur. Les chiffres ci-dessous sont plus anciens.')}</p>}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-4">
          {parts.map(([art, name, word, tone, sub]) => <div key={name} className={cn(card, 'flex items-start gap-4')}><ArtIcon name={art} size={48} /><div className="min-w-0"><p className="mb-1.5 text-[16px] font-bold">{name}</p><Tag tone={tone}>{word}</Tag><p className="mt-1.5 text-[14px] text-ink-muted">{sub}</p></div></div>)}
        </div>
        <h2 className="mb-4 mt-10 text-[20px] font-bold tracking-[-0.02em]">{tx('The server’s computer', 'La machine du serveur')}</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-4">
          <Gauge label={tx('Memory', 'Mémoire')} value={memory} sub={tx(`${s?.memory?.used ?? '–'} used of ${s?.memory?.total ?? '–'}`, `${s?.memory?.used ?? '–'} utilisés sur ${s?.memory?.total ?? '–'}`)} />
          <Gauge label={tx('Processor', 'Processeur')} value={load} sub={tx(`${s?.cpus ?? '–'} cores, last minute`, `${s?.cpus ?? '–'} cœurs, dernière minute`)} />
          <div className={card}><p className="text-[15px] font-semibold">{tx('On without stopping for', 'Allumée sans arrêt depuis')}</p><p className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.02em]">{up(s?.uptime)}</p></div>
        </div>
        <section className={cn(card, 'mt-4')}>
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-[18px] font-bold">{tx('Recommendations', 'Recommandations')}</h2><button type="button" disabled={!smart || ml.data?.sync?.isTraining} onClick={train} className={soft}>{ml.data?.sync?.isTraining ? tx('Updating…', 'Mise à jour…') : tx('Update now', 'Mettre à jour')}</button></div>
          <Facts className="mt-3" items={[[tx('Last update', 'Dernière mise à jour'), ml.data?.sync?.lastTrainingTime ? time(ml.data.sync.lastTrainingTime) : tx('Not since the server started', 'Pas depuis le démarrage du serveur')], [tx('Updates by itself', 'Se met à jour seul'), ml.data ? (ml.data.sync?.autoSyncEnabled ? tx('Yes', 'Oui') : tx('No', 'Non')) : '–']]} />
        </section>
      </Body>
    </AdminShell>
  );
}
