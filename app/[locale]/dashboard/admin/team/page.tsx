'use client';

// The team (owner only): add people by phone or email, choose the areas each can open, and see
// what the team did. Same names and sentences as the app.
import { useState } from 'react';
import { blackBtn, smallBtn } from '@/components/account/ui';
import { AdminShell, TEAM_AREAS, Tabs, type TeamArea } from '@/components/admin/AdminShell';
import { Body, Contact, More, Tag, askForm, card, field, red, useLoad, usePages, useTx } from '@/components/admin/kit';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { Face } from '@/components/dashboard/home/parts';
import { done, failed } from '@/components/feedback/notify';
import { Plus } from '@/components/icons';
import { CheckBox } from '@/components/ui/controls';
import { useCurrency } from '@/hooks/useCurrency';
import { adminExtra, type TeamActivity, type TeamMember } from '@/lib/adminExtra';
import { useAppText, type AppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

/** "PATCH /api/v1/properties/123/approve" → a sentence (the app's list) */
const RULES: [RegExp, string][] = [
  [/^\/properties\/[^/]+\/approve/, 'team.act_approve'], [/^\/properties\/[^/]+\/reject/, 'team.act_reject'], [/^\/properties\/[^/]+\/feature/, 'team.act_feature'],
  [/^\/properties\/[^/]+\/verify/, 'team.act_verify_listing'], [/document|government-id/, 'team.act_document'], [/^\/trust\/identity\//, 'team.act_identity'],
  [/^\/users\/hosts\/[^/]+\/verify/, 'team.act_verify_host'], [/refund/, 'team.act_refund'], [/^\/admin\/review\/payments\/.+\/resolve/, 'team.act_resolve_payment'],
  [/^\/booking-issues\/admin\/.+\/resolve/, 'team.act_issue'], [/^\/reports\//, 'team.act_report'], [/^\/notifications\/admin\/send/, 'team.act_notify'],
  [/^\/chat\/support-inbox\//, 'team.act_support'], [/^\/admin\/team/, 'team.act_team'], [/^\/admin\/hosts/, 'team.act_for_host'], [/^\/essentials\//, 'team.act_essentials'],
  [/^\/(scholarships|languages|insights)\//, 'team.act_content'], [/^\/student-(profiles|properties)\//, 'team.act_students'],
];
const describe = (a: TeamActivity, t: AppText) => {
  const p = a.path.replace(/^\/api\/v\d+/, '');
  const hit = RULES.find(([re]) => re.test(p));
  return hit ? t(hit[1]) : `${a.method} ${p}`;
};

export default function AdminTeamPage() {
  const { tx, time } = useTx();
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState<'members' | 'activity'>('members');
  const team = useLoad(async () => { const d = await adminExtra.team(); return { members: Array.isArray(d?.members) ? d.members : [], limit: d?.refundLimit ?? 0 }; });
  const past = usePages<TeamActivity>(async (page) => { if (tab !== 'activity') return { items: [] }; const r = await adminExtra.activity(page); return { items: r?.items ?? [], pages: r?.hasMore ? page + 1 : page }; }, tab);
  const [edit, setEdit] = useState<TeamMember | 'new' | null>(null);
  const [contact, setContact] = useState('');
  const [areas, setAreas] = useState<TeamArea[]>([]);
  const [busy, setBusy] = useState(false);

  const start = (m: TeamMember | 'new') => { setContact(''); setAreas(m === 'new' ? [] : m.staffPermissions); setEdit(m); };
  const save = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      if (edit === 'new') { await adminExtra.addMember(contact.trim(), areas); done('Added to the team', 'Ajouté à l’équipe'); } else { await adminExtra.setAreas(edit._id, areas); done('Access saved', 'Accès enregistrés'); }
      setEdit(null); team.reload();
    } catch (e) { failed(e); } finally { setBusy(false); }
  };
  const remove = (m: TeamMember) => askForm({
    title: tx(`Remove ${m.name ?? 'this person'} from the team?`, `Retirer ${m.name ?? 'cette personne'} de l’équipe ?`), yes: tx('Remove', 'Retirer'), danger: true, fields: [],
    body: tx('They keep their HoroHouse account but can’t open the admin pages any more.', 'Son compte HoroHouse reste ouvert, mais les pages d’administration lui sont fermées.'),
    run: async () => { await adminExtra.removeMember(m._id); done('Removed from the team', 'Retiré de l’équipe'); team.reload(); },
  });

  return (
    <AdminShell title={tx('Team', 'Équipe')} sub={tx('Who helps you run HoroHouse, and what each person can open.', 'Qui vous aide à gérer HoroHouse, et ce que chacun peut ouvrir.')} ownerOnly
      actions={<button type="button" onClick={() => start('new')} className={cn(blackBtn, 'h-11 px-5')}><Plus className="h-4 w-4" />{tx('Add someone', 'Ajouter quelqu’un')}</button>}>
      <Tabs value={tab} onChange={setTab} items={[{ key: 'members', label: tx('Members', 'Membres') }, { key: 'activity', label: t('team.activity') }]} />
      {tab === 'members' ? (
        <Body of={team} none={!team.data?.members.length} art="people" empty={tx('Nobody in the team yet', 'Personne dans l’équipe pour l’instant')} height={150}>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {team.data?.members.map((m) => (
              <article key={m._id} className={card}>
                <div className="flex items-center gap-4"><Face name={m.name ?? '?'} photo={m.profilePicture} size={52} /><div className="min-w-0"><h2 className="truncate text-[17px] font-bold">{m.name ?? '–'}</h2><p className="text-[14px] text-ink-muted"><Contact of={{ phoneNumber: m.phoneNumber, email: m.email }} /></p></div></div>
                <div className="mt-4 flex flex-wrap gap-2">{m.staffPermissions.map((a) => <Tag key={a}>{t(`team.area_${a}`)}</Tag>)}</div>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  <button type="button" onClick={() => start(m)} className={smallBtn}>{tx('Change access', 'Modifier les accès')}</button>
                  <button type="button" onClick={() => remove(m)} className={red}>{tx('Remove', 'Retirer')}</button>
                </div>
              </article>
            ))}
          </div>
          {!!team.data?.limit && <p className="mt-6 text-[14px] text-ink-muted">{tx(`Someone in the team can refund up to ${formatMoney(team.data.limit)} at a time.`, `Un membre de l’équipe peut rembourser jusqu’à ${formatMoney(team.data.limit)} à la fois.`)}</p>}
        </Body>
      ) : (
        <>
          <p className="mb-5 text-[15px] text-ink-muted">{t('team.activity_sub')}</p>
          <Body of={past} none={!past.items?.length} art="clock" empty={t('team.activity_empty')} height={64} rows={6}>
            <ul className="divide-y divide-line rounded-[24px] border border-line">
              {past.items?.map((a) => (
                <li key={a._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4">
                  <span className="min-w-0 text-[15px]"><b className="font-semibold">{a.actorName ?? (a.actorKind === 'owner' ? tx('Admin', 'Admin') : tx('Team member', 'Membre de l’équipe'))}</b> · <span className="break-words">{describe(a, t)}</span></span>
                  <span className="flex items-center gap-2 text-[14px] text-ink-muted">{!a.ok && <Tag tone="bad">{t('team.act_failed')}</Tag>}{time(a.createdAt)}</span>
                </li>
              ))}
            </ul>
            <More list={past} />
          </Body>
        </>
      )}

      <Sheet open={!!edit} onClose={() => { if (!busy) setEdit(null); }} title={edit === 'new' ? tx('Add someone', 'Ajouter quelqu’un') : edit?.name ?? tx('Change access', 'Modifier les accès')}
        footer={<button type="button" disabled={busy || !areas.length || (edit === 'new' && !contact.trim())} onClick={() => void save()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{edit === 'new' ? tx('Add', 'Ajouter') : tx('Save', 'Enregistrer')}</button>}>
        {edit === 'new' && (
          <div className="mb-6">
            <label htmlFor="t-who" className="mb-1.5 block text-[14px] font-semibold">{tx('Phone or email', 'Téléphone ou e-mail')}</label>
            <input id="t-who" value={contact} onChange={(e) => setContact(e.target.value)} className={field} />
            <p className="mt-1.5 text-[13px] text-ink-muted">{tx('The one of their HoroHouse account.', 'Celui de son compte HoroHouse.')}</p>
          </div>
        )}
        <p className="mb-1 text-[16px] font-bold">{t('team.areas')}</p>
        <div className="divide-y divide-line">
          {TEAM_AREAS.map((a) => (
            <label key={a} className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
              <span><span className="block text-[15px] font-semibold">{t(`team.area_${a}`)}</span><span className="block text-[13px] leading-5 text-ink-muted">{t(`team.area_${a}_sub`)}</span></span>
              <CheckBox checked={areas.includes(a)} onChange={() => setAreas(areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a])} />
            </label>
          ))}
        </div>
      </Sheet>
    </AdminShell>
  );
}
