'use client';

// How the articles are sorted: categories, and the tags people can follow from one to another.
import { useId, useState } from 'react';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { RowMenu } from '@/components/admin/RowMenu';
import { Body, SearchBox, Tag, area, askForm, card, useLoad, useTx } from '@/components/admin/kit';
import { Toggle, blackBtn, field, quietBtn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { done, failed } from '@/components/feedback/notify';
import { Check, Edit, Plus, Trash2, X } from '@/components/icons';
import { insightsAdminApi } from '@/lib/insights-api';
import { cn } from '@/lib/utils';
import type { InsightCategory, InsightTag } from '@/types/insights';

type Category = InsightCategory & { isActive?: boolean; sortOrder?: number };
const COLORS = ['#222222', '#155dfc', '#7C3AED', '#059669', '#D97706', '#DC2626', '#0891B2', '#65A30D'];
const label = 'mb-1.5 block text-[14px] font-semibold';
const inOrder = (a: Category, b: Category) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name);

export default function CategoriesPage() {
  const { tx } = useTx();
  const [tab, setTab] = useState<'categories' | 'tags'>('categories');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<{ key: number; cat?: Category } | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const cats = useLoad<Category[]>(async () => (await insightsAdminApi.getCategories()) ?? []);
  const tags = useLoad<InsightTag[]>(async () => (await insightsAdminApi.getTags({ limit: 200 })).data ?? []);

  const want = q.trim().toLowerCase();
  const shownCats = (cats.data ?? []).filter((c) => !want || c.name.toLowerCase().includes(want));
  const shownTags = (tags.data ?? []).filter((t) => !want || t.name.toLowerCase().includes(want));
  const edit = (cat?: Category) => { setForm({ key: Date.now(), cat }); setOpen(true); };

  const removeCat = (c: Category) => askForm({
    title: tx(`Delete “${c.name}”?`, `Supprimer « ${c.name} » ?`), yes: tx('Delete', 'Supprimer'), danger: true, fields: [],
    body: tx('A category that still has articles can’t be deleted: move them first.', 'Une catégorie qui contient encore des articles ne peut pas être supprimée : déplacez-les d’abord.'),
    run: async () => { await insightsAdminApi.deleteCategory(c._id); cats.setData((cur) => (cur ?? []).filter((x) => x._id !== c._id)); done('Category deleted', 'Catégorie supprimée'); },
  });
  const removeTag = (t: InsightTag) => askForm({
    title: tx(`Delete “${t.name}”?`, `Supprimer « ${t.name} » ?`), yes: tx('Delete', 'Supprimer'), danger: true, fields: [],
    body: tx('It will be taken off every article that uses it.', 'Elle sera retirée de tous les articles qui l’utilisent.'),
    run: async () => { await insightsAdminApi.deleteTag(t._id); tags.setData((cur) => (cur ?? []).filter((x) => x._id !== t._id)); done('Tag deleted', 'Étiquette supprimée'); },
  });
  const addTag = async () => {
    if (!name.trim() || adding) return;
    setAdding(true);
    try { const r = await insightsAdminApi.createTag(name.trim()); tags.setData((cur) => [r, ...(cur ?? [])]); setName(''); done('Tag added', 'Étiquette ajoutée'); } catch (e) { failed(e); } finally { setAdding(false); }
  };

  return (
    <AdminShell title={tx('Categories and tags', 'Catégories et étiquettes')} sub={tx('How articles are sorted on the site.', 'Comment les articles sont classés sur le site.')} area="content"
      actions={tab === 'categories' && <button type="button" onClick={() => edit()} className={cn(blackBtn, 'h-11 px-5')}><Plus className="h-4 w-4" />{tx('Add a category', 'Ajouter une catégorie')}</button>}>
      <Tabs value={tab} onChange={(t) => { setTab(t); setQ(''); }} items={[
        { key: 'categories', label: tx('Categories', 'Catégories'), count: cats.data?.length }, { key: 'tags', label: tx('Tags', 'Étiquettes'), count: tags.data?.length },
      ]} />

      {tab === 'categories' ? (
        <>
          <SearchBox value={q} onChange={setQ} placeholder={tx('Search categories', 'Chercher une catégorie')} className="mb-6" />
          <Body of={cats} none={!shownCats.length} art={want ? 'search' : 'box'} empty={want ? tx('No category matches', 'Aucune catégorie trouvée') : tx('No category yet', 'Aucune catégorie')}>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {shownCats.map((c) => {
                const n = c.postCount ?? 0;
                return (
                  <li key={c._id} className={cn(card, 'flex flex-col')}>
                    <div className="flex items-center gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-hover text-[22px]">{c.icon && !/^[\w-]+$/.test(c.icon) ? c.icon : <ArtIcon name="tag" size={40} />}</span>
                      <div className="min-w-0 flex-1">
                        <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.01em]"><span className="truncate">{c.name}</span>{c.accentColor && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.accentColor }} />}</h2>
                        <p className="text-[14px] text-ink-muted">{n} {tx(n === 1 ? 'article' : 'articles', n > 1 ? 'articles' : 'article')}</p>
                      </div>
                      <RowMenu label={tx(`More for ${c.name}`, `Plus pour ${c.name}`)} items={[
                        { icon: Edit, text: tx('Edit', 'Modifier'), run: () => edit(c) }, { icon: Trash2, text: tx('Delete', 'Supprimer'), danger: true, run: () => removeCat(c) },
                      ]} />
                    </div>
                    {c.description && <p className="mt-3 line-clamp-2 text-[14px] leading-5 text-ink-muted">{c.description}</p>}
                    {c.isActive === false && <div className="mt-3"><Tag tone="wait">{tx('Hidden from the site', 'Masquée du site')}</Tag></div>}
                  </li>
                );
              })}
            </ul>
          </Body>
        </>
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <SearchBox value={q} onChange={setQ} placeholder={tx('Search tags', 'Chercher une étiquette')} />
            <form onSubmit={(e) => { e.preventDefault(); void addTag(); }} className="flex w-full gap-2 md:max-w-[420px]">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={tx('New tag', 'Nouvelle étiquette')} aria-label={tx('New tag', 'Nouvelle étiquette')} className={cn(field, 'min-w-0 flex-1 rounded-full px-5')} />
              <button type="submit" disabled={adding || !name.trim()} className={cn(blackBtn, 'h-[52px]')}>{adding ? <Loader className="text-current" /> : <Plus className="h-4 w-4" />}{tx('Add', 'Ajouter')}</button>
            </form>
          </div>
          <Body of={tags} none={!shownTags.length} art={want ? 'search' : 'box'} empty={want ? tx('No tag matches', 'Aucune étiquette trouvée') : tx('No tag yet', 'Aucune étiquette')} rows={2} height={44}>
            <ul className="flex flex-wrap gap-2">
              {shownTags.map((t) => (
                <li key={t._id} className="flex h-11 items-center gap-2 rounded-full border border-line pl-4 pr-1.5 text-[15px] font-medium">
                  {t.name}{(t.usageCount ?? 0) > 0 && <span className="text-[13px] font-normal text-ink-muted">{t.usageCount}</span>}
                  <button type="button" onClick={() => removeTag(t)} aria-label={tx(`Delete ${t.name}`, `Supprimer ${t.name}`)} className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </Body>
        </>
      )}

      {form && (
        <CategoryForm key={form.key} open={open} cat={form.cat} onClose={() => setOpen(false)} onSaved={(r) => {
          cats.setData((cur) => (form.cat ? (cur ?? []).map((x) => (x._id === r._id ? { ...x, ...r } : x)) : [...(cur ?? []), r]).sort(inOrder));
          setOpen(false);
        }} />
      )}
    </AdminShell>
  );
}

function CategoryForm({ open, cat, onClose, onSaved }: { open: boolean; cat?: Category; onClose: () => void; onSaved: (c: Category) => void }) {
  const { tx } = useTx();
  const id = useId();
  const [v, setV] = useState({ name: cat?.name ?? '', description: cat?.description ?? '', icon: cat?.icon ?? '', order: String(cat?.sortOrder ?? 0), accentColor: cat?.accentColor || COLORS[0], isActive: cat?.isActive ?? true });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<typeof v>) => setV((o) => ({ ...o, ...x }));
  const bad = tried && !v.name.trim();
  const colors = COLORS.some((c) => c.toLowerCase() === v.accentColor.toLowerCase()) ? COLORS : [v.accentColor, ...COLORS];
  const save = async () => {
    setTried(true);
    if (!v.name.trim() || busy) return;
    setBusy(true);
    const { order, ...rest } = v;
    const data = { ...rest, name: v.name.trim(), icon: v.icon.trim(), sortOrder: Number(order) || 0 };
    try {
      const r = cat ? await insightsAdminApi.updateCategory(cat._id, data) : await insightsAdminApi.createCategory(data);
      if (cat) done('Category saved', 'Catégorie enregistrée'); else done('Category added', 'Catégorie ajoutée');
      onSaved(r);
    } catch (e) { failed(e); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={cat ? tx('Edit the category', 'Modifier la catégorie') : tx('New category', 'Nouvelle catégorie')} footer={(
      <div className="flex gap-3">
        <button type="button" disabled={busy} onClick={onClose} className={cn(quietBtn, 'flex-1 px-4')}>{tx('Cancel', 'Annuler')}</button>
        <button type="submit" form={id} disabled={busy} className={cn(blackBtn, 'flex-1 px-4')}>{busy && <Loader className="text-current" />}{cat ? tx('Save', 'Enregistrer') : tx('Add', 'Ajouter')}</button>
      </div>
    )}>
      <form id={id} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-4">
        <div>
          <label htmlFor={`${id}-name`} className={label}>{tx('Name', 'Nom')}</label>
          <input id={`${id}-name`} value={v.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={bad} className={field} />
          {bad && <p className="mt-1.5 text-[13px] text-destructive">{tx('Fill this in.', 'À remplir.')}</p>}
        </div>
        <div><label htmlFor={`${id}-text`} className={label}>{tx('Description', 'Description')}</label><textarea id={`${id}-text`} rows={3} value={v.description} onChange={(e) => set({ description: e.target.value })} className={area} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor={`${id}-icon`} className={label}>{tx('Emoji', 'Emoji')}</label><input id={`${id}-icon`} value={v.icon} onChange={(e) => set({ icon: e.target.value })} className={field} /></div>
          <div><label htmlFor={`${id}-order`} className={label}>{tx('Place in the list', 'Place dans la liste')}</label><input id={`${id}-order`} inputMode="numeric" value={v.order} onChange={(e) => set({ order: e.target.value.replace(/\D/g, '') })} className={field} /></div>
        </div>
        <div>
          <p className={label}>{tx('Colour', 'Couleur')}</p>
          <div role="radiogroup" aria-label={tx('Colour', 'Couleur')} className="flex flex-wrap gap-3">
            {colors.map((c) => {
              const on = v.accentColor.toLowerCase() === c.toLowerCase();
              return <button key={c} type="button" role="radio" aria-checked={on} aria-label={c} onClick={() => set({ accentColor: c })} className={cn('flex h-9 w-9 items-center justify-center rounded-full text-white', on && 'ring-2 ring-ink ring-offset-2')} style={{ backgroundColor: c }}>{on && <Check className="h-4 w-4" />}</button>;
            })}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface-alt px-4 py-3"><span className="text-[15px] font-semibold">{tx('Shown on the site', 'Visible sur le site')}</span><Toggle on={v.isActive} onChange={(on) => set({ isActive: on })} label={tx('Shown on the site', 'Visible sur le site')} /></div>
      </form>
    </Sheet>
  );
}
