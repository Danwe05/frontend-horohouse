'use client';

// Add or edit a person you're helping find a home.
import { useState } from 'react';
import { blackBtn, field } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { done, failed } from '@/components/feedback/notify';
import { Labeled, Num, Tick } from '@/components/listing-form/parts';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { LEAD_TEXT, type Lead } from './words';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Give it a new `key` for each lead: it starts from that lead's values */
export function LeadForm({ open, lead, onClose, onSaved }: { open: boolean; lead?: Lead | null; onClose: () => void; onSaved: (l: Lead) => void }) {
  const { t, lang } = useAppText();
  const T = LEAD_TEXT[lang];
  const [f, setF] = useState(() => ({
    name: lead?.name ?? '', phone: lead?.phone ?? '', email: lead?.email ?? '', interest: lead?.interest ?? '', location: lead?.location ?? '',
    budget: Number(lead?.budget) || 0, priority: lead?.priority ?? ('medium' as const) as NonNullable<Lead['priority']>,
  }));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x }));
  const email = f.email.trim();
  const badName = f.name.trim().length < 2;
  const badEmail = !!email && !EMAIL.test(email);
  const noContact = !f.phone.trim() && !email;

  const save = async () => {
    setTried(true);
    if (badName || badEmail || noContact || busy) return;
    setBusy(true);
    // While editing, an emptied box must be cleared on the server too
    const opt = (v: string) => v.trim() || (lead ? null : undefined);
    const data = { name: f.name.trim(), phone: opt(f.phone), email: opt(f.email), interest: opt(f.interest), location: opt(f.location), budget: f.budget || (lead ? null : undefined), priority: f.priority };
    try {
      const r: any = lead ? await apiClient.updateLead(lead._id, data) : await apiClient.createLead({ ...data, source: 'referral' });
      done(lead ? 'Lead saved' : 'Lead added', lead ? 'Contact enregistré' : 'Contact ajouté');
      onSaved(r?.data ?? r);
    } catch (e) { failed(e, t('leads.save_failed'), t('leads.save_failed')); } finally { setBusy(false); }
  };

  const wrong = 'mt-1.5 text-[14px] text-destructive';
  return (
    <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={lead ? T.editTitle : t('leads.add_title')}
      footer={<button type="button" disabled={busy} onClick={() => void save()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{lead ? T.save : t('leads.save')}</button>}>
      <form className="space-y-4 pt-1" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Labeled label={t('leads.name')}><input value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={100} autoComplete="off" aria-invalid={tried && badName} className={field} /></Labeled>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labeled label={t('leads.phone')}><input value={f.phone} onChange={(e) => set({ phone: e.target.value })} type="tel" maxLength={20} placeholder="6 XX XX XX XX" autoComplete="off" aria-invalid={tried && noContact} className={field} /></Labeled>
          <Labeled label={t('leads.email')}><input value={f.email} onChange={(e) => set({ email: e.target.value })} type="email" maxLength={120} autoComplete="off" aria-invalid={tried && (noContact || badEmail)} className={field} /></Labeled>
        </div>
        {tried && noContact && <p className={wrong}>{t('leads.need_contact')}</p>}
        {tried && badEmail && <p className={wrong}>{T.badEmail}</p>}
        <Labeled label={t('leads.interest')}><input value={f.interest} onChange={(e) => set({ interest: e.target.value })} maxLength={200} placeholder={t('leads.interest_hint')} className={field} /></Labeled>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labeled label={t('leads.location')}><input value={f.location} onChange={(e) => set({ location: e.target.value })} maxLength={120} placeholder="Bonamoussadi, Douala" className={field} /></Labeled>
          <Num label={t('leads.budget', { cur: 'XAF' })} value={f.budget} onChange={(budget) => set({ budget })} />
        </div>
        <div>
          <p className="mb-2 text-[14px] font-semibold">{t('leads.priority')}</p>
          <div className="flex flex-wrap gap-2">{(['low', 'medium', 'high'] as const).map((p) => <Tick key={p} on={f.priority === p} onClick={() => set({ priority: p })}>{t(`leads.priority_${p}`)}</Tick>)}</div>
        </div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
