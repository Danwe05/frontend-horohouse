'use client';

// Writing an article, new or existing: cover, title, summary, text, and what it is filed under.
// The first save creates the draft; from then on the same page changes it.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AdminShell } from '@/components/admin/AdminShell';
import { RowMenu, type RowAction } from '@/components/admin/RowMenu';
import { Body, Tag, area, askForm, card, soft, useLoad, useTx, type Tone } from '@/components/admin/kit';
import { Toggle, blackBtn, field, quietBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { done, failed, warn } from '@/components/feedback/notify';
import {
  Bold, Calendar, ChevronLeft, Code, Eye, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Minus, Quote, Redo, Trash2, Underline, Undo, X, type AppIcon,
} from '@/components/icons';
import { DateTimeInput, Select } from '@/components/ui/controls';
import { articleToHtml, htmlToArticle, safeLink } from '@/lib/article-html';
import { sized } from '@/lib/img';
import { insightsAdminApi } from '@/lib/insights-api';
import { cn } from '@/lib/utils';
import type { InsightCategory, InsightPost, InsightTag, PostStatus, PostType } from '@/types/insights';

const TYPES: PostType[] = ['article', 'neighborhood_guide', 'market_report', 'fraud_alert', 'ai_insight'];
const TONE: Record<PostStatus, Tone> = { published: 'good', draft: 'plain', review: 'wait', scheduled: 'plain', archived: 'bad' };
const label = 'mb-1.5 block text-[14px] font-semibold';
const TITLE_MAX = 160;
const SUMMARY_MAX = 300;

interface Lists { post: InsightPost | null; authors: { _id: string; displayName: string }[]; categories: InsightCategory[]; tags: InsightTag[] }

export function ArticlePage({ id }: { id?: string }) {
  const { tx, lang } = useTx();
  const all = useLoad<Lists>(async () => {
    const [post, a, c, t] = await Promise.all([id ? insightsAdminApi.getPost(id) : null, insightsAdminApi.getAuthors({ limit: 100 }), insightsAdminApi.getCategories(), insightsAdminApi.getTags({ limit: 200 })]);
    return { post, authors: a.data ?? [], categories: c ?? [], tags: t.data ?? [] };
  }, id ?? 'new');
  return (
    <AdminShell title={id ? tx('Edit the article', 'Modifier l’article') : tx('Write an article', 'Écrire un article')} area="content">
      <Link href={`/${lang}/dashboard/insights`} className={cn(soft, '-mt-3 mb-6')}><ChevronLeft className="h-4 w-4" />{tx('All articles', 'Tous les articles')}</Link>
      <Body of={all} rows={3} height={180}>{all.data && <Editor lists={all.data} />}</Body>
    </AdminShell>
  );
}

function Editor({ lists }: { lists: Lists }) {
  const { tx, lang, time } = useTx();
  const router = useRouter();
  const id = useId();
  const first = lists.post;
  const [v, setV] = useState({
    title: first?.title ?? '', excerpt: first?.excerpt ?? '', author: first?.author?._id ?? '', category: first?.category?._id ?? '', tags: (first?.tags ?? []).map((t) => t._id),
    cover: first?.coverImage ?? null, isFeatured: first?.isFeatured ?? false, postType: first?.postType ?? ('article' as PostType),
    // Older articles carry no language: they are in English
    lang: first ? (first.lang === 'fr' ? 'fr' : 'en') : lang === 'fr' ? 'fr' : 'en',
    metaTitle: first?.seo?.metaTitle ?? '', metaDescription: first?.seo?.metaDescription ?? '',
  });
  const [start] = useState(() => articleToHtml(first?.content));
  const text = useRef(start);
  const [saved, setSaved] = useState<{ id: string; slug: string; status: PostStatus; scheduledAt?: string } | null>(first && { id: first._id, slug: first.slug, status: first.status, scheduledAt: first.scheduledAt });
  const [dirty, setDirty] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<'save' | 'publish' | 'plan' | 'cover' | null>(null);
  const [plan, setPlan] = useState(false);
  const [when, setWhen] = useState('');
  const [tagText, setTagText] = useState('');
  const set = (x: Partial<typeof v>) => { setV((o) => ({ ...o, ...x })); setDirty(true); };
  const typed = useCallback((html: string) => { text.current = html; setDirty(true); }, []);

  // Closing the page with unsaved text asks first
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);

  // Cards that float at the bottom of the site stay above the save bar
  useEffect(() => {
    document.body.style.setProperty('--float-bottom', '132px');
    return () => { document.body.style.removeProperty('--float-bottom'); };
  }, []);

  const need = tx('Fill this in.', 'À remplir.');
  const wrong = { title: !v.title.trim(), excerpt: !v.excerpt.trim(), text: tried && !htmlToArticle(text.current).content.length, author: !v.author, category: !v.category };
  const err = (k: keyof typeof wrong) => tried && wrong[k] && <p className="mt-1.5 text-[13px] text-destructive">{need}</p>;

  /** Saves what is on screen. Gives the article's id, or null if something is missing or it failed. */
  const save = async (): Promise<string | null> => {
    setTried(true);
    const content = htmlToArticle(text.current);
    const missing = (['title', 'excerpt', 'author', 'category'] as const).find((k) => wrong[k]) ?? (content.content.length ? null : 'text');
    if (missing) {
      warn('Something is still missing.', 'Il manque encore quelque chose.');
      document.getElementById(`${id}-${missing}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return null;
    }
    const { cover, metaTitle, metaDescription, title, excerpt, ...rest } = v;
    const old = first?.seo;
    // Only what the API takes: it refuses a save with anything else in it
    const data = {
      ...rest, title: title.trim(), excerpt: excerpt.trim(), content,
      coverImage: cover && { url: cover.url, publicId: cover.publicId ?? '', alt: cover.alt, caption: cover.caption, width: cover.width, height: cover.height },
      seo: {
        metaTitle: metaTitle.trim() || title.trim().slice(0, 70), metaDescription: metaDescription.trim() || excerpt.trim().slice(0, 160),
        // The text shown when it is shared follows the article, unless it was written on purpose
        ogTitle: old?.ogTitle && old.ogTitle !== first?.title ? old.ogTitle : title.trim(), ogDescription: old?.ogDescription && old.ogDescription !== first?.excerpt ? old.ogDescription : excerpt.trim(),
        ogImage: cover?.url, canonicalUrl: old?.canonicalUrl, noIndex: old?.noIndex,
      },
    };
    const sent = text.current;
    const r = saved ? await insightsAdminApi.updatePost(saved.id, data) : await insightsAdminApi.createPost(data);
    setSaved({ id: r._id, slug: r.slug, status: r.status, scheduledAt: r.scheduledAt });
    if (text.current === sent) setDirty(false);
    // From now on, reloading the page opens this article rather than an empty one
    if (!saved) window.history.replaceState(null, '', `/${lang}/dashboard/insights/new/${r._id}/edit`);
    return r._id;
  };
  const work = async (what: NonNullable<typeof busy>, run: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(what);
    try { await run(); } catch (e) { failed(e); } finally { setBusy(null); }
  };
  const list = `/${lang}/dashboard/insights`;
  const saveIt = () => work('save', async () => { if (await save()) done('Saved', 'Enregistré'); });
  const publish = () => work('publish', async () => {
    const got = await save();
    if (!got) return;
    await insightsAdminApi.publish(got);
    done('Article published', 'Article publié');
    router.push(list);
  });
  const schedule = () => work('plan', async () => {
    if (!when || new Date(when) <= new Date()) { warn('Choose a time to come.', 'Choisissez une date à venir.'); return; }
    const got = await save();
    if (!got) { setPlan(false); return; }
    const r = await insightsAdminApi.schedule(got, new Date(when).toISOString());
    setSaved((o) => o && { ...o, status: 'scheduled', scheduledAt: r.scheduledAt });
    setPlan(false);
    done('Article scheduled', 'Article programmé');
  });
  const cover = (file?: File) => { if (file) void work('cover', async () => { set({ cover: await insightsAdminApi.uploadCover(file) }); }); };
  const remove = () => saved && askForm({
    title: tx('Delete this article?', 'Supprimer cet article ?'), yes: tx('Delete', 'Supprimer'), danger: true, fields: [],
    body: saved.status === 'published' ? tx('It will disappear from the site. This can’t be undone.', 'Il disparaîtra du site. C’est définitif.') : tx('This can’t be undone.', 'C’est définitif.'),
    run: async () => { await insightsAdminApi.delete(saved.id); setDirty(false); done('Article deleted', 'Article supprimé'); router.push(list); },
  });

  const online = saved?.status === 'published';
  const stateName: Record<PostStatus, string> = {
    published: tx('Published', 'Publié'), draft: tx('Draft', 'Brouillon'), review: tx('To review', 'À relire'), scheduled: tx(`Goes online ${time(saved?.scheduledAt)}`, `En ligne le ${time(saved?.scheduledAt)}`), archived: tx('Archived', 'Archivé'),
  };
  const typeName: Record<PostType, string> = {
    article: tx('Article', 'Article'), neighborhood_guide: tx('Neighbourhood guide', 'Guide de quartier'), market_report: tx('Market report', 'Étude de marché'), fraud_alert: tx('Fraud alert', 'Alerte arnaque'), ai_insight: tx('AI insight', 'Analyse IA'),
  };
  const menu: RowAction[] = [
    ...(online ? [{ icon: Eye, text: tx('See it on the site', 'Voir sur le site'), run: () => { window.open(`/${lang}/insights/${saved.slug}`, '_blank', 'noopener'); } }] : [{ icon: Calendar, text: tx('Publish later', 'Publier plus tard'), run: () => setPlan(true) }]),
    ...(saved ? [{ icon: Trash2, text: tx('Delete', 'Supprimer'), danger: true, run: remove }] : []),
  ];
  // The article may carry a tag the list doesn't have
  const known = [...lists.tags, ...(first?.tags ?? []).filter((t) => !lists.tags.some((x) => x._id === t._id))];
  const want = tagText.trim().toLowerCase();
  const offered = known.filter((t) => !v.tags.includes(t._id) && (!want || t.name.toLowerCase().includes(want))).slice(0, 8);

  return (
    <>
      <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <div className={cn('relative overflow-hidden rounded-[24px] bg-surface-alt', v.cover ? 'aspect-[1200/630]' : 'h-[180px]')}>
            {v.cover && <img src={sized(v.cover.url, 1200)} alt="" className="h-full w-full object-cover" />}
            <label className={cn('cursor-pointer focus-within:ring-2 focus-within:ring-ink', v.cover ? 'absolute bottom-4 left-4 flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold shadow-soft' : 'flex h-full flex-col items-center justify-center gap-2 rounded-[24px] text-center transition-colors hover:bg-surface-hover')}>
              <input type="file" accept="image/*" disabled={!!busy} className="sr-only" onChange={(e) => { cover(e.target.files?.[0]); e.target.value = ''; }} />
              {busy === 'cover' ? <Loader className="text-current" /> : <ImageIcon className={v.cover ? 'h-[18px] w-[18px]' : 'h-7 w-7'} />}
              {v.cover ? tx('Change the photo', 'Changer la photo') : <><span className="text-[16px] font-semibold">{tx('Add a cover photo', 'Ajouter une photo de couverture')}</span><span className="px-6 text-[14px] text-ink-muted">{tx('A wide one works best.', 'Une photo large rend mieux.')}</span></>}
            </label>
            {v.cover && <button type="button" onClick={() => set({ cover: null })} aria-label={tx('Remove the photo', 'Retirer la photo')} className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-soft"><X className="h-[18px] w-[18px]" /></button>}
          </div>

          <div>
            <label htmlFor={`${id}-title`} className={label}>{tx('Title', 'Titre')}</label>
            <textarea id={`${id}-title`} rows={2} maxLength={TITLE_MAX} value={v.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })} aria-invalid={tried && wrong.title} className={cn(area, 'resize-none text-[22px] font-bold leading-8 tracking-[-0.02em] aria-[invalid=true]:border-destructive')} />
            {err('title')}
          </div>
          <div>
            <label htmlFor={`${id}-excerpt`} className={label}>{tx('Summary', 'Résumé')}</label>
            <textarea id={`${id}-excerpt`} rows={3} maxLength={SUMMARY_MAX} value={v.excerpt} onChange={(e) => set({ excerpt: e.target.value })} aria-invalid={tried && wrong.excerpt} placeholder={tx('One or two sentences, shown in the list of articles.', 'Une ou deux phrases, affichées dans la liste des articles.')} className={cn(area, 'resize-none aria-[invalid=true]:border-destructive')} />
            {err('excerpt') || <p className="mt-1.5 text-[13px] text-ink-muted">{v.excerpt.length}/{SUMMARY_MAX}</p>}
          </div>
          <div id={`${id}-text`}>
            <p id={`${id}-text-label`} className={label}>{tx('Text', 'Texte')}</p>
            <TextBox start={start} onChange={typed} labelledBy={`${id}-text-label`} bad={wrong.text} />
            {err('text')}
          </div>
        </div>

        <div className="space-y-5">
          <section className={cn(card, 'space-y-4')}>
            <div id={`${id}-author`}>
              <label htmlFor={`${id}-a`} className={label}>{tx('Author', 'Auteur')}</label>
              <Select id={`${id}-a`} value={v.author} onChange={(e) => set({ author: e.target.value })} aria-invalid={tried && wrong.author} placeholder={tx('Choose', 'Choisir')} className={field}>{lists.authors.map((a) => <option key={a._id} value={a._id}>{a.displayName}</option>)}</Select>
              {err('author')}
            </div>
            <div id={`${id}-category`}>
              <label htmlFor={`${id}-c`} className={label}>{tx('Category', 'Catégorie')}</label>
              <Select id={`${id}-c`} value={v.category} onChange={(e) => set({ category: e.target.value })} aria-invalid={tried && wrong.category} placeholder={tx('Choose', 'Choisir')} className={field}>{lists.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</Select>
              {err('category')}
            </div>
            <div>
              <label htmlFor={`${id}-k`} className={label}>{tx('Kind of article', 'Type d’article')}</label>
              <Select id={`${id}-k`} value={v.postType} onChange={(e) => set({ postType: e.target.value as PostType })} className={field}>{TYPES.map((k) => <option key={k} value={k}>{typeName[k]}</option>)}</Select>
            </div>
            <div>
              <p className={label}>{tx('Written in', 'Écrit en')}</p>
              <div role="radiogroup" aria-label={tx('Written in', 'Écrit en')} className="flex gap-2">
                {(['fr', 'en'] as const).map((l) => <button key={l} type="button" role="radio" aria-checked={v.lang === l} onClick={() => set({ lang: l })} className={cn('h-10 rounded-full px-4 text-[14px] font-semibold', v.lang === l ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{l === 'fr' ? 'Français' : 'English'}</button>)}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 pt-1"><span className="text-[15px] font-semibold">{tx('Feature it', 'Mettre à la une')}</span><Toggle on={v.isFeatured} onChange={(on) => set({ isFeatured: on })} label={tx('Feature it', 'Mettre à la une')} /></div>
          </section>

          <section className={card}>
            <label htmlFor={`${id}-tags`} className={label}>{tx('Tags', 'Étiquettes')}</label>
            {v.tags.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2">
                {v.tags.map((t) => {
                  const name = known.find((x) => x._id === t)?.name ?? '…';
                  return <li key={t} className="flex h-9 items-center gap-1 rounded-full bg-ink pl-3.5 pr-1 text-[14px] font-semibold text-white">{name}<button type="button" onClick={() => set({ tags: v.tags.filter((x) => x !== t) })} aria-label={tx(`Remove ${name}`, `Retirer ${name}`)} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"><X className="h-3.5 w-3.5" /></button></li>;
                })}
              </ul>
            )}
            <input id={`${id}-tags`} value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder={tx('Search tags', 'Chercher une étiquette')} className={field} />
            <div className="mt-3 flex flex-wrap gap-2">
              {offered.map((t) => <button key={t._id} type="button" onClick={() => { set({ tags: [...v.tags, t._id] }); setTagText(''); }} className="h-9 rounded-full bg-surface-hover px-3.5 text-[14px] font-medium transition-colors hover:bg-line">{t.name}</button>)}
              {!offered.length && want && <p className="text-[14px] text-ink-muted">{tx('No tag with that name.', 'Aucune étiquette à ce nom.')}</p>}
            </div>
          </section>

          <section className={cn(card, 'space-y-4')}>
            <div><h2 className="text-[16px] font-bold">{tx('On Google', 'Sur Google')}</h2><p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{tx('Leave empty to use the title and the summary.', 'Laissez vide pour reprendre le titre et le résumé.')}</p></div>
            <div><label htmlFor={`${id}-mt`} className={label}>{tx('Title', 'Titre')}</label><input id={`${id}-mt`} value={v.metaTitle} maxLength={70} placeholder={v.title.slice(0, 70)} onChange={(e) => set({ metaTitle: e.target.value })} className={field} /></div>
            <div><label htmlFor={`${id}-md`} className={label}>{tx('Description', 'Description')}</label><textarea id={`${id}-md`} rows={3} value={v.metaDescription} maxLength={160} placeholder={v.excerpt.slice(0, 160)} onChange={(e) => set({ metaDescription: e.target.value })} className={cn(area, 'resize-none')} /></div>
          </section>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 -mx-5 mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:px-0">
        <div className="flex min-w-0 items-center gap-2.5">
          {saved && <Tag tone={TONE[saved.status]}>{stateName[saved.status]}</Tag>}
          <span className="text-[14px] text-ink-muted" aria-live="polite">{busy === 'save' ? tx('Saving…', 'Enregistrement…') : dirty ? tx('Not saved yet', 'Pas encore enregistré') : saved ? tx('Saved', 'Enregistré') : ''}</span>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          <RowMenu label={tx('More', 'Plus')} items={menu} />
          <button type="button" disabled={!!busy} onClick={() => void saveIt()} className={cn(online ? blackBtn : quietBtn, 'h-11 px-5 max-sm:flex-1')}>{busy === 'save' && <Loader className="text-current" />}{online ? tx('Save changes', 'Enregistrer') : tx('Save draft', 'Enregistrer')}</button>
          {!online && <button type="button" disabled={!!busy} onClick={() => void publish()} className={cn(blackBtn, 'h-11 px-5 max-sm:flex-1')}>{busy === 'publish' && <Loader className="text-current" />}{tx('Publish', 'Publier')}</button>}
        </div>
      </div>

      <Sheet open={plan} onClose={() => { if (!busy) setPlan(false); }} title={tx('Publish later', 'Publier plus tard')} footer={(
        <div className="flex gap-3">
          <button type="button" disabled={!!busy} onClick={() => setPlan(false)} className={cn(quietBtn, 'flex-1 px-4')}>{tx('Cancel', 'Annuler')}</button>
          <button type="button" disabled={!!busy || !when} onClick={() => void schedule()} className={cn(blackBtn, 'flex-1 px-4')}>{busy === 'plan' && <Loader className="text-current" />}{tx('Schedule', 'Programmer')}</button>
        </div>
      )}>
        <p className="mb-4 text-[15px] leading-6 text-ink-muted">{tx('The article goes online by itself at this time.', 'L’article sera mis en ligne tout seul à ce moment.')}</p>
        <DateTimeInput value={when} onChange={(e) => setWhen(e.target.value)} className={field} />
      </Sheet>
    </>
  );
}

/** An empty line, so the first words are already in a paragraph */
const LINE = '<p><br></p>';

/** The text itself, with its buttons. It holds its own content: `start` is only read once. */
function TextBox({ start, onChange, labelledBy, bad }: { start: string; onChange: (html: string) => void; labelledBy: string; bad?: boolean }) {
  const { tx } = useTx();
  const box = useRef<HTMLDivElement>(null);
  const [empty, setEmpty] = useState(!start);
  useEffect(() => { if (box.current) box.current.innerHTML = start || LINE; }, [start]);
  const tell = () => { const el = box.current; if (!el) return; setEmpty(!el.textContent?.trim() && !el.querySelector('img,hr,li')); onChange(el.innerHTML); };
  const run = (cmd: string, value?: string) => { box.current?.focus(); document.execCommand(cmd, false, value); tell(); };
  /** Pressing the same style again gives back ordinary text */
  const style = (tag: string) => {
    const at = window.getSelection()?.anchorNode;
    const el = at instanceof Element ? at : at?.parentElement;
    run('formatBlock', el?.closest(tag) && box.current?.contains(el.closest(tag)) ? '<p>' : `<${tag}>`);
  };
  const link = () => {
    const sel = window.getSelection();
    const range = sel?.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    if (!range || !box.current?.contains(range.commonAncestorContainer)) { warn('Click in the text first.', 'Cliquez d’abord dans le texte.'); return; }
    const at = range.commonAncestorContainer;
    const now = (at instanceof Element ? at : at.parentElement)?.closest('a') ?? null;
    if (range.collapsed && !now) { warn('Select the words to turn into a link.', 'Sélectionnez les mots à transformer en lien.'); return; }
    askForm({
      title: tx('Link', 'Lien'), yes: tx('Save', 'Enregistrer'),
      fields: [{ key: 'url', label: tx('Address', 'Adresse'), value: now?.getAttribute('href') ?? '', placeholder: 'https://…', required: !now, hint: now ? tx('Leave empty to remove the link.', 'Laissez vide pour retirer le lien.') : tx('Starts with https://, or / for a page of the site.', 'Commence par https://, ou / pour une page du site.') }],
      run: async ({ url }) => {
        if (now && !url) { now.replaceWith(...Array.from(now.childNodes)); tell(); return; }
        const href = safeLink(/^[\w-]+(\.[\w-]+)+/.test(url) ? `https://${url}` : url);
        if (!href) { warn('This address doesn’t look right.', 'Cette adresse ne semble pas correcte.'); return false; }
        if (now) now.setAttribute('href', href);
        else {
          const a = document.createElement('a');
          a.setAttribute('href', href);
          try { range.surroundContents(a); } catch { warn('Select words in one paragraph, without a style change in between.', 'Sélectionnez des mots d’un même paragraphe, sans changement de style au milieu.'); return false; }
        }
        tell();
      },
    });
  };
  const tools: ([AppIcon, string, () => void] | null)[] = [
    [Bold, tx('Bold', 'Gras'), () => run('bold')], [Italic, tx('Italic', 'Italique'), () => run('italic')], [Underline, tx('Underline', 'Souligné'), () => run('underline')], [Link2, tx('Link', 'Lien'), link], null,
    [Heading2, tx('Heading', 'Titre'), () => style('h2')], [Heading3, tx('Small heading', 'Petit titre'), () => style('h3')], null,
    [List, tx('List', 'Liste'), () => run('insertUnorderedList')], [ListOrdered, tx('Numbered list', 'Liste numérotée'), () => run('insertOrderedList')], [Quote, tx('Quote', 'Citation'), () => style('blockquote')], [Code, tx('Code', 'Code'), () => style('pre')], [Minus, tx('Line', 'Ligne'), () => run('insertHorizontalRule')], null,
    [Undo, tx('Undo', 'Annuler'), () => run('undo')], [Redo, tx('Redo', 'Rétablir'), () => run('redo')],
  ];
  return (
    <div className={cn('rounded-[24px] border border-field focus-within:border-ink focus-within:ring-1 focus-within:ring-ink', bad && 'border-destructive')}>
      <div role="toolbar" aria-label={tx('Text style', 'Style du texte')} className="sticky top-[72px] z-10 flex items-center gap-0.5 overflow-x-auto rounded-t-[23px] border-b border-line bg-white px-2 py-1.5 [scrollbar-width:none] sm:flex-wrap">
        {tools.map((t, i) => {
          if (!t) return <span key={i} aria-hidden className="mx-1 h-5 w-px shrink-0 bg-line" />;
          const [Icon, name, go] = t;
          // Keeping the mouse press away from the button leaves the selection in the text
          return <button key={name} type="button" title={name} aria-label={name} onMouseDown={(e) => e.preventDefault()} onClick={go} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-hover"><Icon className="h-[18px] w-[18px]" /></button>;
        })}
      </div>
      <div className="relative">
        {empty && <p aria-hidden className="pointer-events-none absolute left-5 top-5 text-[17px] leading-7 text-ink-faint">{tx('Write your article here…', 'Écrivez votre article ici…')}</p>}
        <div
          ref={box} contentEditable suppressContentEditableWarning role="textbox" aria-multiline aria-labelledby={labelledBy}
          onFocus={(e) => { document.execCommand('defaultParagraphSeparator', false, 'p'); if (!e.currentTarget.firstChild) e.currentTarget.innerHTML = LINE; }}
          onInput={tell}
          onPaste={(e) => {
            // Text from Word or a web page comes with fonts and colours: only what the site shows is kept
            e.preventDefault();
            const html = e.clipboardData.getData('text/html');
            if (html) document.execCommand('insertHTML', false, articleToHtml(htmlToArticle(html)));
            else document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
            tell();
          }}
          className={cn(
            'min-h-[420px] break-words p-5 text-[17px] leading-7 outline-none [&>*:first-child]:mt-0 [&_a]:underline [&_a]:underline-offset-2 [&_p]:mb-4',
            '[&_h1]:mb-3 [&_h1]:mt-8 [&_h1]:text-[28px] [&_h1]:font-semibold [&_h1]:leading-tight [&_h2]:mb-3 [&_h2]:mt-7 [&_h2]:text-[24px] [&_h2]:font-semibold [&_h2]:leading-tight [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-[20px] [&_h3]:font-semibold [&_h4]:mb-2 [&_h4]:mt-5 [&_h4]:font-semibold',
            '[&_blockquote]:my-5 [&_blockquote]:border-l-4 [&_blockquote]:border-ink [&_blockquote]:pl-5 [&_blockquote]:italic [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6',
            '[&_hr]:my-7 [&_hr]:border-line [&_img]:my-6 [&_img]:max-w-full [&_img]:rounded-[24px] [&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-2xl [&_pre]:bg-surface-alt [&_pre]:p-4 [&_pre]:text-[14px]',
          )}
        />
      </div>
    </div>
  );
}
