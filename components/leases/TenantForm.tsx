'use client';

// Add or edit a tenant the landlord follows by hand. Give it a new `key` for each tenant.
import { DateInput } from '@/components/ui/controls';
import { useState } from 'react';
import { blackBtn, field } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { done, failed } from '@/components/feedback/notify';
import { Labeled, Num, Pick } from '@/components/listing-form/parts';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { TENANT_TEXT, type Tenant } from './tenants';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const day = (d?: string) => (d ? String(d).slice(0, 10) : '');

export function TenantForm({ tenant, homes, onClose, onSaved }: { tenant?: Tenant | null; homes: any[]; onClose: () => void; onSaved: () => void }) {
  const { lang } = useAppText();
  const T = TENANT_TEXT[lang];
  const [was] = useState(() => ({
    tenantName: tenant?.tenantName ?? '', tenantPhone: tenant?.tenantPhone ?? '', tenantEmail: tenant?.tenantEmail ?? '', propertyId: tenant?.propertyId ? String(tenant.propertyId) : homes.length === 1 ? String(homes[0]._id) : '',
    leaseStart: day(tenant?.leaseStart), leaseEnd: day(tenant?.leaseEnd), monthlyRent: tenant?.monthlyRent ?? 0, depositAmount: tenant?.depositAmount ?? 0, status: tenant?.status ?? ('active' as Tenant['status']), notes: tenant?.notes ?? '',
  }));
  const [f, setF] = useState(was);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x }));

  const email = f.tenantEmail.trim();
  const phone = f.tenantPhone.trim();
  const wrong = f.tenantName.trim().length < 2 ? T.badName : email && !EMAIL.test(email) ? T.badEmail : phone && phone.length < 5 ? T.badPhone : !f.propertyId ? T.badHome
    : !f.leaseStart || !f.leaseEnd ? T.badDates : f.leaseEnd <= f.leaseStart ? T.badOrder : !f.monthlyRent ? T.badRent : '';

  const save = async () => {
    setTried(true);
    if (wrong || busy) return;
    const now: Record<string, unknown> = { ...f, tenantName: f.tenantName.trim(), tenantEmail: email, tenantPhone: phone, notes: f.notes.trim() };
    // The server refuses an empty email or phone, and a listing that went offline: only what changed is sent
    const data = Object.fromEntries(Object.entries(now).filter(([k, v]) => (tenant ? v !== (was as any)[k] : v !== '' && !(k === 'depositAmount' && !v))));
    if (tenant) { if (data.tenantEmail === '') data.tenantEmail = null; if (data.tenantPhone === '') data.tenantPhone = null; }
    if (!Object.keys(data).length) { onClose(); return; }
    setBusy(true);
    try {
      if (tenant) await apiClient.updateTenant(tenant._id, data); else await apiClient.addTenant(data);
      done(tenant ? 'Tenant saved' : 'Tenant added', tenant ? 'Locataire enregistré' : 'Locataire ajouté');
      onSaved();
    } catch (e) { failed(e); setBusy(false); }
  };

  const options: [string, string][] = homes.map((h) => [String(h._id), [h.title, h.city].filter(Boolean).join(' · ')]);
  if (f.propertyId && !options.some(([v]) => v === f.propertyId)) options.unshift([f.propertyId, T.homeGone]);
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={tenant ? T.editTitle : T.add}
      footer={<><p role="alert" className="mb-3 text-[14px] text-destructive empty:hidden">{tried && wrong}</p><button type="button" disabled={busy} onClick={() => void save()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{T.save}</button></>}>
      <div className="space-y-4 pt-1">
        <Labeled label={T.name}><input value={f.tenantName} onChange={(e) => set({ tenantName: e.target.value })} maxLength={100} autoComplete="off" className={field} /></Labeled>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labeled label={T.phone} hint={T.optional}><input type="tel" value={f.tenantPhone} onChange={(e) => set({ tenantPhone: e.target.value })} maxLength={20} placeholder="6 XX XX XX XX" autoComplete="off" className={field} /></Labeled>
          <Labeled label={T.email} hint={T.optional}><input type="email" value={f.tenantEmail} onChange={(e) => set({ tenantEmail: e.target.value })} maxLength={120} autoComplete="off" className={field} /></Labeled>
        </div>
        <Pick label={T.home} value={f.propertyId} onChange={(propertyId) => { const h = homes.find((x) => String(x._id) === propertyId); set({ propertyId, ...(!f.monthlyRent && h?.listingType === 'rent' && Number(h.price) > 0 ? { monthlyRent: Math.round(Number(h.price)) } : {}) }); }} options={options} empty={T.pickHome} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labeled label={T.start}><DateInput value={f.leaseStart} onChange={(e) => set({ leaseStart: e.target.value })} className={field} /></Labeled>
          <Labeled label={T.end}><DateInput value={f.leaseEnd} min={f.leaseStart || undefined} onChange={(e) => set({ leaseEnd: e.target.value })} className={field} /></Labeled>
          <Num label={T.rent} unit="XAF" value={f.monthlyRent} onChange={(monthlyRent) => set({ monthlyRent })} />
          <Num label={T.deposit} unit="XAF" value={f.depositAmount} onChange={(depositAmount) => set({ depositAmount })} />
        </div>
        <Pick label={T.statusLabel} value={f.status} onChange={(v) => set({ status: v as Tenant['status'] })} options={(['active', 'pending', 'ended'] as const).map((s) => [s, T.status[s]])} />
        <Labeled label={T.notes} hint={T.optional}><textarea value={f.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={1000} rows={3} className="w-full resize-none rounded-2xl border border-field p-4 text-[16px] leading-6 outline-none focus:border-ink focus:ring-1 focus:ring-ink" /></Labeled>
      </div>
    </Sheet>
  );
}
