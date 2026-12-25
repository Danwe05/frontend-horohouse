'use client';

// One lead: status, ways to reach them, details, notes.
import { useState } from 'react';
import { Mail, MessageCircle, Pencil, Phone, Trash2, type AppIcon } from '@/components/icons';
import { blackBtn, quietBtn, smallBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { Tick } from '@/components/listing-form/parts';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { LEAD_STATUSES, LEAD_TEXT, whatsappOf, type Lead } from './words';

export function LeadSheet({ lead, onClose, onChange, onEdit, onDeleted }: { lead: Lead; onClose: () => void; onChange: (l: Lead) => void; onEdit: () => void; onDeleted: () => void }) {
  const { t, lang, locale } = useAppText();
  const T = LEAD_TEXT[lang];
  const { formatMoney } = useCurrency();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const day = (d: string) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  const save = async (data: Partial<Lead>, key: string) => {
    setBusy(key);
    try { const r: any = await apiClient.updateLead(lead._id, data); onChange(r?.data ?? r); return true; } catch (e) { failed(e, t('leads.save_failed'), t('leads.save_failed')); return false; } finally { setBusy(''); }
  };
  const setStatus = async (status: Lead['status']) => { if (status !== lead.status && await save({ status }, status)) done('Status changed', 'Statut modifié'); };
  // Reaching out is remembered, and a new lead becomes "contacted"
  const reached = () => { void save({ lastContactedAt: new Date().toISOString(), ...(lead.status === 'new' ? { status: 'contacted' as const } : {}) }, 'reach'); };
  const addNote = async () => {
    const content = note.trim();
    if (!content) return;
    setBusy('note');
    try { const r: any = await apiClient.addLeadNote(lead._id, content); onChange(r?.data ?? r); setNote(''); done('Note added', 'Note ajoutée'); } catch (e) { failed(e); } finally { setBusy(''); }
  };
  const remove = async () => {
    if (!(await confirmAction({ title: t('leads.delete_title', { name: lead.name }), body: t('leads.delete_body'), yes: T.deleteYes, danger: true }))) return;
    setBusy('delete');
    try { await apiClient.deleteLead(lead._id); done('Lead deleted', 'Contact supprimé'); onDeleted(); } catch (e) { failed(e); setBusy(''); }
  };

  const wa = whatsappOf(lead.phone);
  const ways: [string, string, AppIcon, boolean][] = [
    ...(lead.phone ? [[`tel:${lead.phone.replace(/[^\d+]/g, '')}`, t('leads.call'), Phone, false] as [string, string, AppIcon, boolean]] : []),
    ...(wa.length >= 8 ? [[`https://wa.me/${wa}`, 'WhatsApp', MessageCircle, true] as [string, string, AppIcon, boolean]] : []),
    ...(lead.email ? [[`mailto:${lead.email}`, t('leads.email_btn'), Mail, false] as [string, string, AppIcon, boolean]] : []),
  ];
  const rows: [string, string][] = ([
    [t('leads.phone'), lead.phone], [t('leads.email'), lead.email], [t('leads.interest'), lead.interest], [t('leads.location'), lead.location],
    [t('leads.budget', { cur: 'XAF' }).replace(/\s*\(.*\)/, ''), lead.budget ? formatMoney(Number(lead.budget)) : ''], [t('leads.priority'), lead.priority ? t(`leads.priority_${lead.priority}`) : ''],
  ] as [string, string | null | undefined][]).filter((r): r is [string, string] => !!r[1]);
  const notes = [...(lead.notes ?? [])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

  return (
    <Sheet open onClose={onClose} title={lead.name}>
      <p className="-mt-1 text-[14px] text-ink-muted">{lead.lastContactedAt ? t('leads.last_contact', { date: day(lead.lastContactedAt) }) : t('leads.added', { date: day(lead.createdAt) })}</p>
      {ways.length > 0 && (
        <div className="mt-5 flex gap-2">
          {ways.map(([href, label, Icon, out]) => <a key={href} href={href} onClick={reached} {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={cn(quietBtn, 'min-w-0 flex-1 px-3')}><Icon className="h-[18px] w-[18px]" />{label}</a>)}
        </div>
      )}
      <p className="mb-2 mt-6 text-[14px] font-semibold">{t('leads.status')}</p>
      <div className="flex flex-wrap gap-2">{LEAD_STATUSES.map((s) => <Tick key={s} on={lead.status === s} onClick={() => void setStatus(s)}>{busy === s && <Loader className="text-current" />}{t(`leads.status_${s}`)}</Tick>)}</div>

      <div className="mb-1 mt-7 flex items-center justify-between"><h3 className="text-[18px] font-bold">{T.details}</h3><button type="button" onClick={onEdit} className={smallBtn}><Pencil className="h-4 w-4" />{T.edit}</button></div>
      <dl className="divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3 text-[15px]"><dt className="shrink-0 text-ink-muted">{k}</dt><dd className="min-w-0 break-words text-right font-medium">{v}</dd></div>)}</dl>

      <h3 className="mb-3 mt-7 text-[18px] font-bold">{t('leads.notes')}</h3>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} placeholder={t('leads.note_placeholder')} aria-label={t('leads.note_placeholder')} className="w-full resize-none rounded-2xl border border-field p-4 text-[16px] leading-6 outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink" />
      <button type="button" disabled={!note.trim() || !!busy} onClick={() => void addNote()} className={cn(blackBtn, 'mt-2 h-11')}>{busy === 'note' && <Loader className="text-current" />}{t('leads.add_note')}</button>
      {notes.length ? <ul className="mt-4 space-y-2">{notes.map((n, i) => <li key={n._id ?? i} className="rounded-[18px] bg-surface-alt p-4"><p className="whitespace-pre-wrap break-words text-[15px] leading-6">{n.content}</p><p className="mt-1.5 text-[13px] text-ink-muted">{day(n.createdAt)}</p></li>)}</ul> : <p className="mt-4 text-[14px] text-ink-muted">{T.noNotes}</p>}

      <button type="button" disabled={!!busy} onClick={() => void remove()} className="mt-8 inline-flex items-center gap-2 text-[15px] font-semibold text-destructive hover:underline disabled:opacity-50">{busy === 'delete' ? <Loader className="text-current" /> : <Trash2 className="h-4 w-4" />}{t('leads.delete')}</button>
    </Sheet>
  );
}
