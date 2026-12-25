'use client';

// The people who sign the articles.
import { useId, useState } from 'react';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { RowMenu } from '@/components/admin/RowMenu';
import { Body, More, SearchBox, Tag, area, card, usePages, useTx } from '@/components/admin/kit';
import { Toggle, blackBtn, field, quietBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { done, failed } from '@/components/feedback/notify';
import { Edit, Plus } from '@/components/icons';
import { sized } from '@/lib/img';
import { insightsAdminApi } from '@/lib/insights-api';
import { cn } from '@/lib/utils';

type Role = 'editor' | 'contributor' | 'guest';
interface Author {
  _id: string; displayName: string; slug: string; title?: string; bio?: string; avatar?: string; role: Role; isActive: boolean; publishedPostCount?: number;
  social?: { twitter?: string; linkedin?: string; website?: string }; user?: { _id: string; email?: string } | string | null;
}
const ROLES: Role[] = ['editor', 'contributor', 'guest'];
const emailOf = (a: Author) => (a.user && typeof a.user === 'object' ? a.user.email : undefined);
const label = 'mb-1.5 block text-[14px] font-semibold';

function useRoleName() {
  const { tx } = useTx();
  return (r: Role) => (r === 'editor' ? tx('Editor', 'Rédacteur') : r === 'guest' ? tx('Guest', 'Invité') : tx('Contributor', 'Contributeur'));
}

export default function AuthorsPage() {
  const { tx } = useTx();
  const roleName = useRoleName();
  const [role, setRole] = useState<'all' | Role>('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<{ key: number; author?: Author } | null>(null);
  const [open, setOpen] = useState(false);
  const list = usePages<Author>(async (page) => {
    const r = await insightsAdminApi.getAuthors({ page, limit: 50, ...(role !== 'all' && { role }) });
    const total = r.meta?.total ?? 0;
    return { items: r.data ?? [], total, pages: Math.ceil(total / 50) };
  }, role);
  const edit = (author?: Author) => { setForm({ key: Date.now(), author }); setOpen(true); };
  const want = q.trim().toLowerCase();
  const shown = (list.items ?? []).filter((a) => !want || a.displayName.toLowerCase().includes(want) || emailOf(a)?.toLowerCase().includes(want));

  return (
    <AdminShell title={tx('Authors', 'Auteurs')} sub={tx('The people who sign the articles.', 'Les personnes qui signent les articles.')} area="content"
      actions={<button type="button" onClick={() => edit()} className={cn(blackBtn, 'h-11 px-5')}><Plus className="h-4 w-4" />{tx('Add an author', 'Ajouter un auteur')}</button>}>
      <Tabs value={role} onChange={setRole} items={[
        { key: 'all', label: tx('All', 'Tous') }, { key: 'editor', label: tx('Editors', 'Rédacteurs') }, { key: 'contributor', label: tx('Contributors', 'Contributeurs') }, { key: 'guest', label: tx('Guests', 'Invités') },
      ]} />
      <SearchBox value={q} onChange={setQ} placeholder={tx('Name or email', 'Nom ou e-mail')} className="mb-6" />
      <Body of={list} none={!shown.length} art={want ? 'search' : 'people'} empty={want ? tx('No author matches', 'Aucun auteur trouvé') : tx('No author here', 'Aucun auteur ici')} height={132}>
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {shown.map((a) => {
            const n = a.publishedPostCount ?? 0;
            return (
              <li key={a._id} className={cn(card, 'flex gap-4')}>
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-hover text-[20px] font-bold">
                  {a.avatar ? <img src={sized(a.avatar, 160)} alt="" loading="lazy" className="h-full w-full object-cover" /> : a.displayName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[17px] font-bold tracking-[-0.01em]">{a.displayName}</h2>
                  <p className="truncate text-[14px] text-ink-muted">{[a.title, emailOf(a)].filter(Boolean).join(' · ') || tx('No title yet', 'Sans fonction')}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Tag>{roleName(a.role)}</Tag>
                    <Tag tone={a.isActive ? 'good' : 'wait'}>{a.isActive ? tx('Active', 'Actif') : tx('Off', 'Désactivé')}</Tag>
                    <span className="ml-1 text-[13px] text-ink-muted">{n} {tx(n === 1 ? 'article' : 'articles', n > 1 ? 'articles' : 'article')}</span>
                  </div>
                </div>
                <RowMenu label={tx(`More for ${a.displayName}`, `Plus pour ${a.displayName}`)} items={[{ icon: Edit, text: tx('Edit', 'Modifier'), run: () => edit(a) }]} />
              </li>
            );
          })}
        </ul>
        <More list={list} />
      </Body>
      {form && (
        <AuthorForm key={form.key} open={open} author={form.author} onClose={() => setOpen(false)} onSaved={(r) => {
          // The server sends the account back as a bare id: keep the one already shown
          list.setItems((cur) => (form.author ? (cur ?? []).map((x) => (x._id === r._id ? { ...x, ...r, user: x.user } : x)) : [r, ...(cur ?? [])]));
          setOpen(false);
        }} />
      )}
    </AdminShell>
  );
}

function AuthorForm({ open, author, onClose, onSaved }: { open: boolean; author?: Author; onClose: () => void; onSaved: (a: Author) => void }) {
  const { tx } = useTx();
  const roleName = useRoleName();
  const id = useId();
  const [v, setV] = useState({
    userId: '', displayName: author?.displayName ?? '', title: author?.title ?? '', bio: author?.bio ?? '', avatar: author?.avatar ?? '', role: author?.role ?? ('editor' as Role), isActive: author?.isActive ?? true,
    twitter: author?.social?.twitter ?? '', linkedin: author?.social?.linkedin ?? '', website: author?.social?.website ?? '',
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<typeof v>) => setV((o) => ({ ...o, ...x }));
  const noName = !v.displayName.trim();
  const badId = !!v.userId.trim() && !/^[0-9a-f]{24}$/i.test(v.userId.trim());
  const save = async () => {
    setTried(true);
    if (noName || badId || busy) return;
    setBusy(true);
    const { userId, twitter, linkedin, website, ...rest } = v;
    const data = { ...rest, displayName: v.displayName.trim(), social: { twitter: twitter.trim(), linkedin: linkedin.trim(), website: website.trim() } };
    try {
      const r = author ? await insightsAdminApi.updateAuthor(author._id, data) : await insightsAdminApi.createAuthor({ ...data, ...(userId.trim() && { userId: userId.trim() }) } as any);
      if (author) done('Author saved', 'Auteur enregistré'); else done('Author added', 'Auteur ajouté');
      onSaved(r);
    } catch (e) { failed(e); } finally { setBusy(false); }
  };
  type Text = 'userId' | 'displayName' | 'title' | 'avatar' | 'twitter' | 'linkedin' | 'website';
  const input = (k: Text, text: string, more: { placeholder?: string; hint?: string; err?: string | false } = {}) => (
    <div>
      <label htmlFor={`${id}-${k}`} className={label}>{text}</label>
      <input id={`${id}-${k}`} value={v[k]} onChange={(e) => set({ [k]: e.target.value })} placeholder={more.placeholder} aria-invalid={!!more.err} className={field} />
      {(more.err || more.hint) && <p className={cn('mt-1.5 text-[13px] leading-5', more.err ? 'text-destructive' : 'text-ink-muted')}>{more.err || more.hint}</p>}
    </div>
  );
  return (
    <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={author ? tx('Edit the author', 'Modifier l’auteur') : tx('New author', 'Nouvel auteur')} footer={(
      <div className="flex gap-3">
        <button type="button" disabled={busy} onClick={onClose} className={cn(quietBtn, 'flex-1 px-4')}>{tx('Cancel', 'Annuler')}</button>
        <button type="submit" form={id} disabled={busy} className={cn(blackBtn, 'flex-1 px-4')}>{busy && <Loader className="text-current" />}{author ? tx('Save', 'Enregistrer') : tx('Add', 'Ajouter')}</button>
      </div>
    )}>
      <form id={id} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-4">
        {input('displayName', tx('Name', 'Nom'), { err: tried && noName && tx('Fill this in.', 'À remplir.') })}
        {input('title', tx('Job', 'Fonction'), { placeholder: tx('Housing writer', 'Journaliste logement') })}
        <div>
          <p className={label}>{tx('Role', 'Rôle')}</p>
          <div role="radiogroup" aria-label={tx('Role', 'Rôle')} className="flex flex-wrap gap-2">
            {ROLES.map((r) => <button key={r} type="button" role="radio" aria-checked={v.role === r} onClick={() => set({ role: r })} className={cn('h-10 rounded-full px-4 text-[14px] font-semibold', v.role === r ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{roleName(r)}</button>)}
          </div>
        </div>
        <div><label htmlFor={`${id}-bio`} className={label}>{tx('A few words about them', 'Quelques mots de présentation')}</label><textarea id={`${id}-bio`} rows={3} value={v.bio} onChange={(e) => set({ bio: e.target.value })} className={area} /></div>
        {input('avatar', tx('Link to their photo', 'Lien de la photo'), { placeholder: 'https://…' })}
        {input('website', tx('Website', 'Site web'), { placeholder: 'https://…' })}
        {input('linkedin', 'LinkedIn', { placeholder: 'https://…' })}
        {input('twitter', 'X (Twitter)', { placeholder: 'https://…' })}
        {!author && input('userId', tx('HoroHouse account number (optional)', 'Numéro du compte HoroHouse (facultatif)'), { hint: tx('Only if this person has an account.', 'Seulement si la personne a un compte.'), err: tried && badId && tx('24 letters and numbers.', '24 lettres et chiffres.') })}
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface-alt px-4 py-3"><span className="text-[15px] font-semibold">{tx('Active', 'Actif')}</span><Toggle on={v.isActive} onChange={(on) => set({ isActive: on })} label={tx('Active', 'Actif')} /></div>
      </form>
    </Sheet>
  );
}
