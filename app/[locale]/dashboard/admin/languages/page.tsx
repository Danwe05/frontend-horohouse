'use client';

// Language courses editor: courses → units → lessons → exercises, with an AI first draft to review.
import { useState } from 'react';
import { Toggle, blackBtn, quietBtn } from '@/components/account/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { Body, Tag, area, askForm, card, field, soft, useLoad, useTx, type Tx } from '@/components/admin/kit';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { done, failed } from '@/components/feedback/notify';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Plus, Sparkles, Trash2 } from '@/components/icons';
import { Select } from '@/components/ui/controls';
import apiClient from '@/lib/api';
import type { Exercise, ExerciseType, Lang } from '@/lib/languages';
import { cn } from '@/lib/utils';

interface AdminLesson { _id: string; title: string; isPublished: boolean; exercises: Exercise[] }
interface AdminUnit { _id: string; title: string; level: string; lessons: AdminLesson[] }
interface AdminCourse { _id: string; slug: string; targetLang: Lang; baseLang: Lang; isPublished: boolean; title: { en?: string; fr?: string }; description: { en?: string; fr?: string }; units: AdminUnit[] }

const base = '/languages/admin/courses';
const unwrap = (r: any) => (r && !Array.isArray(r) && r.data !== undefined && r._id === undefined ? r.data : r);
const call = async (method: string, url: string, data?: any) => unwrap(await apiClient.request({ method, url, ...(data !== undefined ? { data } : {}) }));
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const TYPES: ExerciseType[] = ['choice', 'tiles', 'type', 'match', 'fill', 'listen', 'speak'];
const LANGS: Lang[] = ['en', 'fr', 'zh'];
const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
const langName = (l: Lang, tx: Tx) => (l === 'en' ? tx('English', 'Anglais') : l === 'fr' ? tx('French', 'Français') : tx('Chinese', 'Chinois'));
const typeName = (k: ExerciseType, tx: Tx) => ({
  choice: tx('Choose the answer', 'Choisir la réponse'), tiles: tx('Put the words in order', 'Remettre les mots en ordre'), type: tx('Write the answer', 'Écrire la réponse'), match: tx('Match the pairs', 'Relier les paires'),
  fill: tx('Fill in the gap', 'Compléter la phrase'), listen: tx('Listen and answer', 'Écouter et répondre'), speak: tx('Say it aloud', 'Dire à voix haute'),
}[k]);
const round = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-hover disabled:opacity-30';
const label = 'mb-1.5 block text-[14px] font-semibold';

export default function AdminLanguagesPage() {
  const { tx, fr } = useTx();
  const all = useLoad<AdminCourse[]>(async () => { const r = await call('GET', base); return Array.isArray(r) ? r : []; });
  const [openId, setOpenId] = useState<string | null>(null);
  const [at, setAt] = useState<{ unitId: string; lessonId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const course = all.data?.find((c) => c._id === openId) ?? null;
  const name = (c: AdminCourse) => c.title[fr ? 'fr' : 'en'] || c.title.en || c.slug;
  // Every course change returns the whole course
  const apply = (c: AdminCourse) => all.setData((cur) => (cur ?? []).map((x) => (x._id === c._id ? c : x)));
  const change = async (method: string, path: string, data?: any) => { const r = await call(method, `${base}${path}`, data); if (r?._id) apply(r); return r; };
  const quick = async (method: string, path: string, data?: any) => { setBusy(true); try { await change(method, path, data); } catch (e) { failed(e); } finally { setBusy(false); } };
  const sure = (title: string, run: () => Promise<unknown>) => askForm({ title, yes: tx('Delete', 'Supprimer'), danger: true, fields: [], body: tx('This can’t be undone.', 'C’est définitif.'), run: async () => { await run(); done('Deleted', 'Supprimé'); } });
  const goTo = (l: typeof at) => { setAt(l); window.scrollTo(0, 0); };

  const create = () => askForm({
    title: tx('New course', 'Nouveau cours'), yes: tx('Create', 'Créer'),
    fields: [
      { key: 'targetLang', label: tx('Language to learn', 'Langue à apprendre'), kind: 'choice', value: 'en', options: LANGS.map((l) => ({ value: l, label: langName(l, tx) })) },
      { key: 'baseLang', label: tx('Explained in', 'Expliqué en'), kind: 'choice', value: 'fr', options: LANGS.map((l) => ({ value: l, label: langName(l, tx) })) },
      { key: 'titleEn', label: tx('Name in English', 'Nom en anglais'), required: true, max: 80 }, { key: 'titleFr', label: tx('Name in French', 'Nom en français'), required: true, max: 80 },
    ],
    run: async (v) => {
      if (v.targetLang === v.baseLang) { failed(undefined, 'Choose two different languages.', 'Choisissez deux langues différentes.'); return false; }
      const slug = v.titleEn.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `${v.targetLang}-${v.baseLang}`;
      const r = await call('POST', base, { ...v, slug });
      if (r?._id) { all.setData((cur) => [...(cur ?? []), r]); setOpenId(r._id); }
      done('Course created', 'Cours créé');
    },
  });
  const unitForm = (c: AdminCourse, u?: AdminUnit) => askForm({
    title: u ? tx('Edit the unit', 'Modifier l’unité') : tx('New unit', 'Nouvelle unité'), yes: tx('Save', 'Enregistrer'),
    fields: [{ key: 'title', label: tx('Name', 'Nom'), value: u?.title, required: true, max: 120 }, { key: 'level', label: tx('Level', 'Niveau'), kind: 'choice', value: u?.level ?? 'A1', options: LEVELS.map((l) => ({ value: l, label: l })) }],
    run: async (v) => { await change(u ? 'PATCH' : 'POST', `/${c._id}/units${u ? `/${u._id}` : ''}`, v); done('Unit saved', 'Unité enregistrée'); },
  });
  const lessonForm = (c: AdminCourse, u: AdminUnit) => askForm({
    title: tx('New lesson', 'Nouvelle leçon'), yes: tx('Add', 'Ajouter'), fields: [{ key: 'title', label: tx('Name', 'Nom'), required: true, max: 120 }],
    run: async (v) => { await change('POST', `/${c._id}/units/${u._id}/lessons`, v); done('Lesson added', 'Leçon ajoutée'); },
  });

  if (course && at) {
    const unit = course.units.find((u) => u._id === at.unitId);
    const l = unit?.lessons.find((x) => x._id === at.lessonId);
    if (unit && l) return (
      <AdminShell title={l.title} sub={`${name(course)} · ${unit.title}`} area="content" narrow>
        <LessonEditor key={l._id} course={course} unit={unit} lesson={l} tx={tx} onSaved={apply} onBack={() => goTo(null)} />
      </AdminShell>
    );
  }

  if (course) return (
    <AdminShell title={name(course)} sub={`${langName(course.targetLang, tx)} · ${tx('explained in', 'expliqué en')} ${langName(course.baseLang, tx).toLowerCase()}`} area="content" narrow>
      <button type="button" onClick={() => setOpenId(null)} className={cn(soft, 'mb-5')}><ChevronLeft className="h-4 w-4" />{tx('All courses', 'Tous les cours')}</button>
      <section className={cn(card, 'mb-5 flex items-center justify-between gap-4')}><p className="text-[16px] font-semibold">{tx('Learners can see this course', 'Visible des apprenants')}</p><Toggle on={course.isPublished} disabled={busy} label={tx('Learners can see this course', 'Visible des apprenants')} onChange={(v) => void quick('PATCH', `/${course._id}`, { isPublished: v })} /></section>
      <div className="space-y-4">
        {course.units.map((u, i) => (
          <section key={u._id} className={card}>
            <div className="flex flex-wrap items-center gap-1">
              <h2 className="min-w-[160px] flex-1 text-[17px] font-bold">{i + 1}. {u.title} <span className="text-[14px] font-normal text-ink-muted">{u.level}</span></h2>
              <button type="button" aria-label={tx('Move up', 'Monter')} disabled={busy || i === 0} onClick={() => void quick('POST', `/${course._id}/units/${u._id}/move`, { dir: 'up' })} className={round}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label={tx('Move down', 'Descendre')} disabled={busy || i === course.units.length - 1} onClick={() => void quick('POST', `/${course._id}/units/${u._id}/move`, { dir: 'down' })} className={round}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" aria-label={tx('Edit the unit', 'Modifier l’unité')} onClick={() => unitForm(course, u)} className={round}><Pencil className="h-4 w-4" /></button>
              <button type="button" aria-label={tx('Delete the unit', 'Supprimer l’unité')} onClick={() => sure(tx(`Delete “${u.title}” and its lessons?`, `Supprimer « ${u.title} » et ses leçons ?`), () => change('DELETE', `/${course._id}/units/${u._id}`))} className={cn(round, 'text-destructive')}><Trash2 className="h-4 w-4" /></button>
            </div>
            <ul className="mt-2 divide-y divide-line">
              {u.lessons.map((l) => (
                <li key={l._id} className="flex items-center gap-2 py-1">
                  <button type="button" onClick={() => goTo({ unitId: u._id, lessonId: l._id })} className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl px-2 text-left hover:bg-surface-alt">
                    <span className="min-w-0"><span className="block truncate text-[15px] font-semibold">{l.title}</span><span className="block text-[13px] text-ink-muted">{l.exercises.length} {tx(l.exercises.length === 1 ? 'exercise' : 'exercises', l.exercises.length > 1 ? 'exercices' : 'exercice')}</span></span>
                    <span className="flex items-center gap-2">{!l.isPublished && <Tag>{tx('Draft', 'Brouillon')}</Tag>}<ChevronRight className="h-4 w-4 text-ink-faint" /></span>
                  </button>
                  <button type="button" aria-label={tx('Delete the lesson', 'Supprimer la leçon')} onClick={() => sure(tx(`Delete “${l.title}”?`, `Supprimer « ${l.title} » ?`), () => change('DELETE', `/${course._id}/units/${u._id}/lessons/${l._id}`))} className={cn(round, 'text-destructive')}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => lessonForm(course, u)} className={cn(soft, 'mt-3')}><Plus className="h-4 w-4" />{tx('Add a lesson', 'Ajouter une leçon')}</button>
          </section>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => unitForm(course)} className={blackBtn}><Plus className="h-4 w-4" />{tx('Add a unit', 'Ajouter une unité')}</button>
        <button type="button" onClick={() => sure(tx('Delete this course and all its lessons?', 'Supprimer ce cours et toutes ses leçons ?'), async () => { await call('DELETE', `${base}/${course._id}`); setOpenId(null); all.reload(); })} className="h-11 px-3 text-[15px] font-semibold text-destructive underline underline-offset-4">{tx('Delete the course', 'Supprimer le cours')}</button>
      </div>
    </AdminShell>
  );

  return (
    <AdminShell title={tx('Language courses', 'Cours de langues')} sub={tx('The lessons people follow in the app and on the website.', 'Les leçons suivies dans l’app et sur le site.')} area="content"
      actions={<button type="button" onClick={create} className={cn(blackBtn, 'h-11 px-5')}><Plus className="h-4 w-4" />{tx('New course', 'Nouveau cours')}</button>}>
      <Body of={all} none={!all.data?.length} art="globe" empty={tx('No course yet', 'Aucun cours')}>
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {all.data?.map((c) => (
            <li key={c._id}><button type="button" onClick={() => { setOpenId(c._id); window.scrollTo(0, 0); }} className={cn(card, 'flex w-full items-center gap-4 text-left transition-colors hover:bg-surface-alt')}>
              <ArtIcon name="globe" size={48} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-bold">{name(c)}</span><span className="block text-[14px] text-ink-muted">{langName(c.targetLang, tx)} · {tx('explained in', 'expliqué en')} {langName(c.baseLang, tx).toLowerCase()} · {c.units.length} {tx(c.units.length === 1 ? 'unit' : 'units', c.units.length > 1 ? 'unités' : 'unité')}</span></span>
              <Tag tone={c.isPublished ? 'good' : 'plain'}>{c.isPublished ? tx('Visible', 'Visible') : tx('Hidden', 'Caché')}</Tag>
            </button></li>
          ))}
        </ul>
      </Body>
    </AdminShell>
  );
}

function LessonEditor({ course, unit, lesson, tx, onSaved, onBack }: { course: AdminCourse; unit: AdminUnit; lesson: AdminLesson; tx: Tx; onSaved: (c: AdminCourse) => void; onBack: () => void }) {
  const [title, setTitle] = useState(lesson.title);
  const [published, setPublished] = useState(lesson.isPublished);
  // The key keeps what is being typed with its exercise when the order changes
  const [list, setList] = useState<{ key: number; ex: Exercise }[]>(() => (lesson.exercises ?? []).map((ex, key) => ({ key, ex })));
  const [theme, setTheme] = useState(lesson.title);
  const [level, setLevel] = useState(LEVELS.includes(unit.level) ? unit.level : 'A1');
  const [drafting, setDrafting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const edit = (f: (cur: typeof list) => typeof list) => { setTouched(true); setList(f); };
  const set = (key: number, patch: Partial<Exercise>) => edit((cur) => cur.map((x) => (x.key === key ? { key, ex: { ...x.ex, ...patch } } : x)));
  const move = (i: number, by: number) => edit((cur) => { const n = [...cur]; [n[i], n[i + by]] = [n[i + by], n[i]]; return n; });
  const add = (more: Exercise[]) => edit((cur) => { const from = Math.max(-1, ...cur.map((x) => x.key)) + 1; return [...cur, ...more.map((ex, i) => ({ key: from + i, ex }))]; });

  const draft = async () => {
    setDrafting(true);
    try {
      const r = await call('POST', '/languages/admin/draft', { targetLang: course.targetLang, baseLang: course.baseLang, theme: theme.trim(), level });
      const ex: Exercise[] = r?.exercises ?? [];
      add(ex);
      done(`${ex.length} exercises added. Check them before publishing.`, `${ex.length} exercices ajoutés. Vérifiez-les avant de publier.`);
    } catch (e) { failed(e); } finally { setDrafting(false); }
  };
  const save = async () => {
    setSaving(true);
    try {
      const c = await call('PATCH', `${base}/${course._id}/units/${unit._id}/lessons/${lesson._id}`, { title: title.trim(), isPublished: published, exercises: list.map(({ ex }) => { const { _id, ...rest } = ex; return rest; }) });
      if (c?._id) onSaved(c);
      setTouched(false);
      done('Lesson saved', 'Leçon enregistrée');
    } catch (e) { failed(e); } finally { setSaving(false); }
  };
  const back = () => (touched ? askForm({ title: tx('Leave without saving?', 'Quitter sans enregistrer ?'), body: tx('What you changed in this lesson will be lost.', 'Vos changements dans cette leçon seront perdus.'), yes: tx('Leave', 'Quitter'), danger: true, fields: [], run: async () => onBack() }) : onBack());

  return (
    <div className="space-y-5">
      <button type="button" onClick={back} className={soft}><ChevronLeft className="h-4 w-4" />{tx('Back to the course', 'Retour au cours')}</button>
      <section className={cn(card, 'space-y-5')}>
        <div><label htmlFor="l-title" className={label}>{tx('Name of the lesson', 'Nom de la leçon')}</label><input id="l-title" value={title} onChange={(e) => { setTouched(true); setTitle(e.target.value); }} className={field} /></div>
        <div className="flex items-center justify-between gap-4"><p className="text-[15px] font-semibold">{tx('Learners can see it', 'Visible des apprenants')}</p><Toggle on={published} onChange={(v) => { setTouched(true); setPublished(v); }} label={tx('Learners can see it', 'Visible des apprenants')} /></div>
        {published && list.length < 3 && <p className="text-[14px] text-[#B25E02]">{tx('A lesson needs at least 3 exercises to be useful.', 'Une leçon a besoin d’au moins 3 exercices.')}</p>}
      </section>
      <section className={cn(card, 'border-0 bg-surface-alt')}>
        <h2 className="flex items-center gap-2 text-[17px] font-bold"><Sparkles className="h-5 w-5" />{tx('First draft by AI', 'Premier jet par l’IA')}</h2>
        <p className="mb-4 mt-1 text-[14px] text-ink-muted">{tx('Writes about 10 exercises on a theme. Always check them.', 'Écrit environ 10 exercices sur un thème. Vérifiez-les toujours.')}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input value={theme} onChange={(e) => setTheme(e.target.value)} aria-label={tx('Theme', 'Thème')} placeholder={tx('Theme, e.g. at the market', 'Thème, ex. au marché')} className={cn(field, 'min-w-0 sm:flex-1')} />
          <Select value={level} onChange={(e) => setLevel(e.target.value)} aria-label={tx('Level', 'Niveau')} className={cn(field, 'sm:w-28')}>{LEVELS.map((lv) => <option key={lv} value={lv}>{lv}</option>)}</Select>
          <button type="button" disabled={drafting || theme.trim().length < 3} onClick={() => void draft()} className={cn(blackBtn, 'h-[52px]')}>{drafting && <Loader className="text-current" />}{tx('Write it', 'Rédiger')}</button>
        </div>
      </section>
      {list.map(({ key, ex }, i) => (
        <section key={key} className={cn(card, 'space-y-4')}>
          <div className="flex items-center gap-1">
            <span className="mr-2 text-[17px] font-bold">{i + 1}</span>
            <Select value={ex.type} onChange={(e) => set(key, { type: e.target.value as ExerciseType })} aria-label={tx('Kind of exercise', 'Type d’exercice')} className="h-11 min-w-0 flex-1 rounded-full border border-line-strong px-4 text-[14px] font-semibold sm:max-w-[260px]">{TYPES.map((k) => <option key={k} value={k}>{typeName(k, tx)}</option>)}</Select>
            <span className="ml-auto flex">
              <button type="button" aria-label={tx('Move up', 'Monter')} disabled={i === 0} onClick={() => move(i, -1)} className={round}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label={tx('Move down', 'Descendre')} disabled={i === list.length - 1} onClick={() => move(i, 1)} className={round}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" aria-label={tx('Delete', 'Supprimer')} onClick={() => edit((cur) => cur.filter((x) => x.key !== key))} className={cn(round, 'text-destructive')}><Trash2 className="h-4 w-4" /></button>
            </span>
          </div>
          {ex.type !== 'match' && <div><label htmlFor={`p-${key}`} className={label}>{tx('Question', 'Question')}</label><input id={`p-${key}`} value={ex.prompt} onChange={(e) => set(key, { prompt: e.target.value })} className={field} /></div>}
          {ex.type === 'match' ? (
            <div><label htmlFor={`m-${key}`} className={label}>{tx('Pairs, one per line: word = meaning', 'Paires, une par ligne : mot = sens')}</label><textarea id={`m-${key}`} rows={4} defaultValue={(ex.pairs ?? []).map((p) => `${p.left} = ${p.right}`).join('\n')} onChange={(e) => set(key, { pairs: lines(e.target.value).map((x) => { const [left, ...r] = x.split('='); return { left: left.trim(), right: r.join('=').trim() }; }) })} className={area} /></div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label htmlFor={`a-${key}`} className={label}>{tx('Right answers, one per line', 'Bonnes réponses, une par ligne')}</label><textarea id={`a-${key}`} rows={3} defaultValue={(ex.answers ?? []).join('\n')} onChange={(e) => set(key, { answers: lines(e.target.value) })} className={area} /></div>
              {ex.type !== 'type' && ex.type !== 'speak' && <div><label htmlFor={`o-${key}`} className={label}>{ex.type === 'tiles' ? tx('Words to place, one per line', 'Mots à placer, un par ligne') : tx('Choices, one per line', 'Choix, un par ligne')}</label><textarea id={`o-${key}`} rows={3} defaultValue={(ex.options ?? []).join('\n')} onChange={(e) => set(key, { options: lines(e.target.value) })} className={area} /></div>}
            </div>
          )}
          <div><label htmlFor={`e-${key}`} className={label}>{tx('Explanation (optional)', 'Explication (facultatif)')}</label><input id={`e-${key}`} value={ex.explanation ?? ''} onChange={(e) => set(key, { explanation: e.target.value || undefined })} className={field} /></div>
        </section>
      ))}
      <div className="sticky bottom-4 z-10 flex gap-2 rounded-full bg-white p-2 shadow-float max-md:bottom-24">
        <button type="button" onClick={() => add([{ type: 'choice', prompt: '', answers: [], options: [], pairs: [] }])} className={cn(quietBtn, 'flex-1 px-3')}><Plus className="h-4 w-4" />{tx('Exercise', 'Exercice')}</button>
        <button type="button" disabled={saving || !title.trim()} onClick={() => void save()} className={cn(blackBtn, 'flex-1 px-3')}>{saving && <Loader className="text-current" />}{tx('Save', 'Enregistrer')}</button>
      </div>
    </div>
  );
}
