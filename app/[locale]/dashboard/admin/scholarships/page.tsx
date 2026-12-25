'use client';

// Scholarships the team keeps up to date: list (published, drafts, expired), add, edit, delete.
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Toggle, blackBtn, quietBtn } from '@/components/account/ui';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { Body, SearchBox, Tag, area, askForm, card, field, red, soft, useLoad, useSlow, useTx } from '@/components/admin/kit';
import { Loader } from '@/components/brand/Loader';
import { done, failed } from '@/components/feedback/notify';
import { ChevronLeft, Plus } from '@/components/icons';
import { CheckBox, DateInput, Select } from '@/components/ui/controls';
import { useAppText } from '@/lib/app-text';
import { SCHOLARSHIP_LEVELS, scholarshipsApi, type Scholarship, type ScholarshipLevel } from '@/lib/scholarships';
import { cn } from '@/lib/utils';

type Status = 'published' | 'draft' | 'expired';
const PROVIDERS = ['government', 'university', 'foundation', 'company', 'other'];
const COVERS = ['fullyFunded', 'tuition', 'housing', 'allowance', 'flights'] as const;

type Form = {
  title: string; provider: string; providerType: string; description: string; levels: ScholarshipLevel[]; fields: string; destinationCountry: string;
  destinationCity: string; eligibleNationalities: string; coverage: Record<(typeof COVERS)[number], boolean> & { amountText: string }; deadline: string;
  language: string; requirements: string; documents: string; applyUrl: string; sourceUrl: string; isPublished: boolean;
};
const empty = (): Form => ({
  title: '', provider: '', providerType: 'government', description: '', levels: [], fields: '', destinationCountry: '', destinationCity: '',
  eligibleNationalities: 'Cameroon', coverage: { fullyFunded: false, tuition: false, housing: false, allowance: false, flights: false, amountText: '' },
  deadline: '', language: '', requirements: '', documents: '', applyUrl: 'https://', sourceUrl: '', isPublished: false,
});
const fromItem = (s: Scholarship): Form => ({
  title: s.title, provider: s.provider, providerType: s.providerType ?? 'other', description: s.description ?? '', levels: s.levels ?? [], fields: (s.fields ?? []).join(', '),
  destinationCountry: s.destinationCountry, destinationCity: s.destinationCity ?? '', eligibleNationalities: (s.eligibleNationalities ?? []).join(', '),
  coverage: { fullyFunded: !!s.coverage?.fullyFunded, tuition: !!s.coverage?.tuition, housing: !!s.coverage?.housing, allowance: !!s.coverage?.allowance, flights: !!s.coverage?.flights, amountText: s.coverage?.amountText ?? '' },
  deadline: s.deadline ? s.deadline.slice(0, 10) : '', language: s.language ?? '', requirements: (s.requirements ?? []).join('\n'), documents: (s.documents ?? []).join('\n'),
  applyUrl: s.applyUrl, sourceUrl: s.sourceUrl ?? '', isPublished: s.isPublished,
});
const split = (t: string, sep: RegExp) => t.split(sep).map((x) => x.trim()).filter(Boolean);
const label = 'mb-1.5 block text-[14px] font-semibold';

export default function AdminScholarshipsPage() {
  const { tx, day } = useTx();
  const { t } = useAppText();
  const [status, setStatus] = useState<Status>('published');
  const [q, setQ] = useState('');
  const slow = useSlow(q.trim());
  const list = useLoad<Scholarship[]>(async () => { const r: any = await scholarshipsApi.adminList({ status, q: slow || undefined }); return Array.isArray(r) ? r : r?.items ?? []; }, `${status}|${slow}`);
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
  const [busy, setBusy] = useState<'save' | 'check' | null>(null);
  const [tried, setTried] = useState(false);
  const open = (id: string | null, form: Form) => { setTried(false); setEditing({ id, form }); window.scrollTo(0, 0); };

  const save = async (checked: boolean) => {
    if (!editing || busy) return;
    const f = editing.form;
    setTried(true);
    if (f.title.trim().length < 3 || f.provider.trim().length < 2 || f.destinationCountry.trim().length < 2 || !/^https:\/\/.+\..+/.test(f.applyUrl.trim())) {
      failed(undefined, 'Some fields are missing. They are marked in red.', 'Il manque des informations. Elles sont en rouge.'); return;
    }
    const body: any = {
      title: f.title.trim(), provider: f.provider.trim(), providerType: f.providerType, description: f.description.trim() || undefined, levels: f.levels,
      fields: split(f.fields, /,/), destinationCountry: f.destinationCountry.trim(), destinationCity: f.destinationCity.trim() || undefined,
      eligibleNationalities: split(f.eligibleNationalities, /,/), coverage: { ...f.coverage, amountText: f.coverage.amountText.trim() || undefined },
      deadline: f.deadline ? new Date(`${f.deadline}T23:59:00`).toISOString() : editing.id ? null : undefined, language: f.language.trim() || undefined,
      requirements: split(f.requirements, /\n/), documents: split(f.documents, /\n/), applyUrl: f.applyUrl.trim(), sourceUrl: f.sourceUrl.trim() || undefined,
      isPublished: f.isPublished, ...(checked ? { markChecked: true } : {}),
    };
    setBusy(checked ? 'check' : 'save');
    try {
      if (editing.id) await scholarshipsApi.update(editing.id, body); else await scholarshipsApi.create(body);
      done('Scholarship saved', 'Bourse enregistrée'); setEditing(null); list.reload();
    } catch (e) { failed(e); } finally { setBusy(null); }
  };
  const remove = (s: Scholarship) => askForm({
    title: tx('Delete this scholarship?', 'Supprimer cette bourse ?'), yes: tx('Delete', 'Supprimer'), danger: true, fields: [],
    body: tx(`“${s.title}” also disappears for students who saved it.`, `« ${s.title} » disparaît aussi chez les étudiants qui l’ont enregistrée.`),
    run: async () => { await scholarshipsApi.remove(s._id); done('Scholarship deleted', 'Bourse supprimée'); list.reload(); },
  });

  if (editing) {
    const f = editing.form;
    const set = (patch: Partial<Form>) => setEditing({ ...editing, form: { ...f, ...patch } });
    const input = (text: string, key: keyof Form, props: InputHTMLAttributes<HTMLInputElement> = {}, bad = false, hint?: string) => (
      <div><label htmlFor={`s-${key}`} className={label}>{text}</label><input id={`s-${key}`} {...props} value={f[key] as string} aria-invalid={tried && bad} onChange={(e) => set({ [key]: e.target.value } as any)} className={field} />{hint && <p className="mt-1.5 text-[13px] text-ink-muted">{hint}</p>}</div>
    );
    const long = (text: string, key: keyof Form, rows = 4) => <div><label htmlFor={`s-${key}`} className={label}>{text}</label><textarea id={`s-${key}`} rows={rows} value={f[key] as string} onChange={(e) => set({ [key]: e.target.value } as any)} className={area} /></div>;
    const group = (title: string, children: ReactNode) => <section className={cn(card, 'space-y-5 sm:p-6')}><h2 className="text-[18px] font-bold tracking-[-0.01em]">{title}</h2>{children}</section>;
    const two = 'grid grid-cols-1 gap-5 sm:grid-cols-2';
    const commas = tx('Separate with commas. Empty means any.', 'Séparez par des virgules. Vide veut dire toutes.');
    return (
      <AdminShell title={editing.id ? tx('Edit the scholarship', 'Modifier la bourse') : tx('New scholarship', 'Nouvelle bourse')} area="content" narrow>
        <button type="button" onClick={() => setEditing(null)} className={cn(soft, 'mb-5')}><ChevronLeft className="h-4 w-4" />{tx('All scholarships', 'Toutes les bourses')}</button>
        <form noValidate onSubmit={(e) => { e.preventDefault(); void save(true); }} className="space-y-5">
          {group(t('admin_scholarships.sec_basics'), <>
            {input(t('admin_scholarships.f_title'), 'title', { maxLength: 160 }, f.title.trim().length < 3)}
            <div className={two}>
              {input(t('admin_scholarships.f_provider'), 'provider', { maxLength: 120 }, f.provider.trim().length < 2)}
              <div><label htmlFor="s-type" className={label}>{t('admin_scholarships.f_provider_type')}</label><Select id="s-type" value={f.providerType} onChange={(e) => set({ providerType: e.target.value })} className={field}>{PROVIDERS.map((p) => <option key={p} value={p}>{t(`admin_scholarships.provider_${p}`)}</option>)}</Select></div>
            </div>
            {long(t('admin_scholarships.f_description'), 'description', 5)}
          </>)}
          {group(t('scholarships.what_covers'), <>
            <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
              {COVERS.map((c) => <label key={c} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]"><CheckBox checked={f.coverage[c]} onChange={(e) => set({ coverage: { ...f.coverage, [c]: e.target.checked } })} />{c === 'fullyFunded' ? t('scholarships.fully_funded') : t(`scholarships.cov_${c}_long`)}</label>)}
            </div>
            <div><label htmlFor="s-amount" className={label}>{t('admin_scholarships.f_amount')}</label><input id="s-amount" value={f.coverage.amountText} maxLength={120} placeholder={tx('e.g. €1,200 a month', 'ex. 1 200 € par mois')} onChange={(e) => set({ coverage: { ...f.coverage, amountText: e.target.value } })} className={field} /></div>
          </>)}
          {group(t('admin_scholarships.sec_where'), <>
            <div className={two}>
              {input(t('admin_scholarships.f_country'), 'destinationCountry', { maxLength: 60 }, f.destinationCountry.trim().length < 2, t('admin_scholarships.country_hint'))}
              {input(t('admin_scholarships.f_city'), 'destinationCity', { maxLength: 60 })}
            </div>
            <div>
              <p className={label}>{t('scholarships.levels')}</p>
              <div className="flex flex-wrap gap-2">{SCHOLARSHIP_LEVELS.map((l) => <button key={l} type="button" aria-pressed={f.levels.includes(l)} onClick={() => set({ levels: f.levels.includes(l) ? f.levels.filter((x) => x !== l) : [...f.levels, l] })} className={cn('h-10 rounded-full px-4 text-[14px] font-semibold', f.levels.includes(l) ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{t(`scholarships.level_${l}`)}</button>)}</div>
              <p className="mt-1.5 text-[13px] text-ink-muted">{t('admin_scholarships.none_any')}</p>
            </div>
            {input(t('scholarships.fields'), 'fields', {}, false, commas)}
            {input(t('scholarships.nationalities'), 'eligibleNationalities', {}, false, commas)}
          </>)}
          {group(t('admin_scholarships.sec_dates'), <div className={two}>
            <div>
              <label htmlFor="s-date" className={label}>{t('scholarships.deadline')}</label><DateInput id="s-date" value={f.deadline} onChange={(e) => set({ deadline: e.target.value })} className={field} />
              <p className="mt-1.5 text-[13px] text-ink-muted">{f.deadline ? <button type="button" onClick={() => set({ deadline: '' })} className="underline underline-offset-2">{tx('Remove the date', 'Retirer la date')}</button> : tx('No date means open all year.', 'Sans date : ouverte toute l’année.')}</p>
            </div>
            {input(t('scholarships.language'), 'language', { maxLength: 40 })}
          </div>)}
          {group(t('admin_scholarships.sec_apply'), <>
            {long(tx('Requirements, one per line', 'Conditions, une par ligne'), 'requirements')}
            {long(tx('Documents, one per line', 'Documents, un par ligne'), 'documents')}
            {input(t('admin_scholarships.f_apply'), 'applyUrl', { type: 'url' }, !/^https:\/\/.+\..+/.test(f.applyUrl.trim()), t('admin_scholarships.https_hint'))}
            {input(t('admin_scholarships.f_source'), 'sourceUrl', { type: 'url' })}
          </>)}
          <section className={cn(card, 'flex items-center justify-between gap-4')}><p className="text-[16px] font-semibold">{tx('Students can see it', 'Visible des étudiants')}</p><Toggle on={f.isPublished} onChange={(v) => set({ isPublished: v })} label={tx('Students can see it', 'Visible des étudiants')} /></section>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button type="submit" disabled={!!busy} className={blackBtn}>{busy === 'check' && <Loader className="text-current" />}{tx('Save, details checked today', 'Enregistrer, vérifiée aujourd’hui')}</button>
            <button type="button" disabled={!!busy} onClick={() => void save(false)} className={quietBtn}>{busy === 'save' && <Loader className="text-current" />}{tx('Save only', 'Enregistrer seulement')}</button>
          </div>
        </form>
      </AdminShell>
    );
  }

  return (
    <AdminShell title={tx('Scholarships', 'Bourses')} sub={t('admin_scholarships.desc')} area="content"
      actions={<button type="button" onClick={() => open(null, empty())} className={cn(blackBtn, 'h-11 px-5')}><Plus className="h-4 w-4" />{tx('Add a scholarship', 'Ajouter une bourse')}</button>}>
      <SearchBox value={q} onChange={setQ} placeholder={t('admin_scholarships.search')} className="mb-5" />
      <Tabs value={status} onChange={setStatus} items={[{ key: 'published', label: tx('Published', 'Publiées') }, { key: 'draft', label: tx('Drafts', 'Brouillons') }, { key: 'expired', label: tx('Expired', 'Expirées') }]} />
      <Body of={list} none={!list.data?.length} art="cap" empty={tx('No scholarship here', 'Aucune bourse ici')} height={130}>
        <ul className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {list.data?.map((s) => {
            const old = !s.lastCheckedAt || Date.now() - Date.parse(s.lastCheckedAt) > 60 * 86_400_000;
            return (
              <li key={s._id} className={card}>
                <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 text-[16px] font-bold leading-snug">{s.title}</h2>{old && <Tag tone="wait">{t('admin_scholarships.stale')}</Tag>}</div>
                <p className="mt-1 text-[14px] leading-6 text-ink-muted">{[s.provider, s.destinationCountry].filter(Boolean).join(' · ')}<br />{s.deadline ? `${t('scholarships.deadline')} ${day(s.deadline)}` : t('scholarships.open_all_year')}{s.lastCheckedAt ? ` · ${tx('checked', 'vérifiée le')} ${day(s.lastCheckedAt)}` : ''}</p>
                <div className="mt-4 flex gap-2"><button type="button" onClick={() => open(s._id, fromItem(s))} className={soft}>{tx('Edit', 'Modifier')}</button><button type="button" onClick={() => remove(s)} className={red}>{tx('Delete', 'Supprimer')}</button></div>
              </li>
            );
          })}
        </ul>
      </Body>
    </AdminShell>
  );
}
