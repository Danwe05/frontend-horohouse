'use client';

// Name, email, phone and photo: one row each, edited on its own (app/settings/personal-info.tsx).
import { Loader } from '@/components/brand/Loader';
import { useRef, useState } from 'react';

import { toast } from 'sonner';
import { Person } from '@/components/property/listing/parts';
import { ROLES, type SignUpRole } from '@/components/auth/SignUpSteps';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { errorCode, errorStatus, isRealPhone, useMe } from './me';
import { blackBtn, Empty, field, Item, List, quietBtn, Skeleton, smallBtn } from './ui';

type Field = 'name' | 'email' | 'phoneNumber' | 'city' | 'address' | 'bio' | 'agency' | 'licenseNumber' | 'website';
/** Shortest and longest text the server takes */
const LIMITS: Partial<Record<Field, [number, number]>> = { city: [2, 50], address: [5, 200], bio: [10, 1000], agency: [2, 100], licenseNumber: [5, 50] };
const LOCAL = {
  en: { photo: 'Profile photo', photoSub: 'JPG, PNG or WebP, 5 MB at most', change: 'Change', about: 'About you', city: 'City', bio: 'A few words about you', agency: 'Agency', licenseNumber: 'Licence number', address: 'Address', website: 'Website', short: (n: number) => `Write at least ${n} characters.`, badSite: 'Enter a full address, like https://example.com', bigPhoto: 'Choose an image of 5 MB at most.', role: 'How you use HoroHouse', roleSub: 'This changes what your dashboard shows. Your bookings and messages stay.', adminRole: 'Administrators can’t switch here.' },
  fr: { photo: 'Photo de profil', photoSub: 'JPG, PNG ou WebP, 5 Mo maximum', change: 'Changer', about: 'À propos de vous', city: 'Ville', bio: 'Quelques mots sur vous', agency: 'Agence', licenseNumber: 'Numéro de licence', address: 'Adresse', website: 'Site web', short: (n: number) => `Écrivez au moins ${n} caractères.`, badSite: 'Entrez une adresse complète, comme https://exemple.com', bigPhoto: 'Choisissez une image de 5 Mo maximum.', role: 'Votre utilisation de HoroHouse', roleSub: 'Cela change ce que montre votre tableau de bord. Vos réservations et messages restent.', adminRole: 'Un administrateur ne peut pas changer ici.' },
};

export default function PersonalInfo() {
  const { t, lang } = useAppText();
  const L = LOCAL[lang];
  const { refreshAuth } = useAuth();
  const { me, failed, reload, setMe } = useMe();
  const [open, setOpen] = useState<Field | null>(null);
  const [value, setValue] = useState('');
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  if (failed) return <Empty art="wifi" title={t('trips.error_title')} sub={t('trips.error_sub')} action={t('trips.retry')} onClick={() => void reload()} />;
  if (!me) return <Skeleton rows={5} />;

  const agent = me.role === 'agent';
  const phone = isRealPhone(me.phoneNumber) ? me.phoneNumber : '';
  const edit = (f: Field) => { setOpen(f); setValue(String((f === 'phoneNumber' ? phone : me[f]) ?? '')); setBad(''); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!open) return;
    let v = value.trim();
    if (open === 'name' && v.length < 2) return setBad(t('settings.err_name'));
    const min = LIMITS[open]?.[0];
    if (min && v.length < min) return setBad(L.short(min));
    if (open === 'website') {
      if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
      if (!/^https?:\/\/.+\..+$/i.test(v)) return setBad(L.badSite);
    }
    if (open === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setBad(t('settings.err_email'));
    if (open === 'phoneNumber') {
      const digits = v.replace(/[^\d+]/g, '');
      v = digits.startsWith('+') ? digits : /^6\d{8}$/.test(digits) ? `+237${digits}` : `+${digits}`;
      if (!/^\+[1-9]\d{7,14}$/.test(v)) return setBad(t('settings.err_phone'));
    }
    setBusy(open);
    try {
      const changedEmail = open === 'email' && v.toLowerCase() !== String(me.email ?? '').toLowerCase();
      const r: any = await apiClient.updateProfile({ [open]: v });
      setMe({ ...me, ...(r?.user ?? r) });
      if (changedEmail) {
        // The new address still has to be confirmed
        const sent = await apiClient.resendEmailVerification().then(() => true, () => false);
        toast.success(t('settings.email_changed'), sent ? { description: t('settings.email_confirm_sent', { email: v }) } : undefined);
      } else toast.success(t('settings.saved'));
      setOpen(null);
      if (open === 'name' || open === 'email') void refreshAuth();
    } catch (err) {
      const code = errorCode(err);
      setBad(code === 'EMAIL_TAKEN' ? t('settings.err_email_taken') : code === 'PHONE_TAKEN' ? t('settings.err_phone_taken')
        : errorStatus(err) === 400 && open === 'email' ? t('settings.err_email') : errorStatus(err) === 400 && open === 'phoneNumber' ? t('settings.err_phone') : t('settings.sec_error_generic'));
    } finally { setBusy(null); }
  };

  const photo = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/') || f.size > 5 * 1024 * 1024) { toast.error(L.bigPhoto); return; }
    setBusy('photo');
    try { await apiClient.uploadProfilePicture(f); await reload(); void refreshAuth(); toast.success(t('settings.saved')); }
    catch (err) { toast.error(errorMessage(err, t('settings.sec_error_generic'))); } finally { setBusy(null); }
  };
  const resend = async () => {
    setBusy('resend');
    try { await apiClient.resendEmailVerification(); toast.success(t('settings.email_confirm_sent', { email: me.email })); }
    catch (err) { toast.error(errorMessage(err, t('settings.sec_error_generic'))); } finally { setBusy(null); }
  };
  const setRole = async (r: SignUpRole) => {
    if (r === me.role) { setRoleOpen(false); return; }
    setBusy(r);
    try { await apiClient.setRole(r); await reload(); await refreshAuth(); setRoleOpen(false); toast.success(t('settings.saved')); }
    catch (err) { toast.error(errorMessage(err, t('settings.sec_error_generic'))); } finally { setBusy(null); }
  };

  const label: Record<Field, string> = { name: t('settings.name_label'), email: t('settings.email_label'), phoneNumber: t('settings.phone_label'), city: L.city, bio: L.bio, agency: L.agency, licenseNumber: L.licenseNumber, address: L.address, website: L.website };
  const about: Partial<Record<Field, string>> = { name: t('settings.name_edit_desc'), email: t('settings.email_edit_desc'), phoneNumber: t('settings.phone_edit_desc') };
  const button = (f: Field, has: boolean) => <button type="button" onClick={() => edit(f)} aria-label={`${has ? t('settings.edit') : t('settings.add')} – ${label[f]}`} className={smallBtn}>{has ? t('settings.edit') : t('settings.add')}</button>;
  const current = ROLES.find((r) => r.role === me.role) ?? ROLES[0];

  return (
    <>
      <List>
        <div className="flex items-center gap-4 px-5 py-5">
          <Person name={me.name} photo={me.profilePicture} size={72} />
          <div className="min-w-0 flex-1"><p className="text-[16px] font-semibold">{L.photo}</p><p className="mt-0.5 text-[14px] text-ink-muted">{L.photoSub}</p></div>
          <button type="button" onClick={() => file.current?.click()} disabled={busy === 'photo'} className={smallBtn}>{busy === 'photo' && <Loader className="text-current" />}{me.profilePicture ? L.change : t('settings.add')}</button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <Item title={label.name} sub={me.name || t('settings.not_provided')}>{button('name', !!me.name)}</Item>
        <Item title={label.email} sub={me.email ? <><span className="break-all">{me.email}</span> · {me.emailVerified ? <span className="font-medium text-[#008A05]">{t('settings.verified')}</span> : <>{t('settings.not_verified')} · <button type="button" disabled={busy === 'resend'} onClick={() => void resend()} className="font-semibold text-ink underline underline-offset-2">{t('settings.resend_link')}</button></>}</> : t('settings.not_provided')}>{button('email', !!me.email)}</Item>
        <Item title={label.phoneNumber} sub={phone || t('settings.not_provided')}>{button('phoneNumber', !!phone)}</Item>
      </List>
      <p className="mt-4 text-[14px] leading-5 text-ink-muted">{t('settings.personal_info_sub')}</p>

      <List title={L.about}>
        <Item title={L.city} sub={me.city || t('settings.not_provided')}>{button('city', !!me.city)}</Item>
        <Item title={L.address} sub={me.address || t('settings.not_provided')}>{button('address', !!me.address)}</Item>
        <Item title={L.bio} sub={me.bio ? <span className="line-clamp-3 whitespace-pre-line">{me.bio}</span> : t('settings.not_provided')}>{button('bio', !!me.bio)}</Item>
        {agent && <Item title={L.agency} sub={me.agency || t('settings.not_provided')}>{button('agency', !!me.agency)}</Item>}
        {agent && <Item title={L.licenseNumber} sub={me.licenseNumber || t('settings.not_provided')}>{button('licenseNumber', !!me.licenseNumber)}</Item>}
        {agent && <Item title={L.website} sub={me.website || t('settings.not_provided')}>{button('website', !!me.website)}</Item>}
        <Item title={L.role} sub={me.role === 'admin' ? `${t('profile.role_admin')} · ${L.adminRole}` : t(`register.role_${current.id}_label`)}>
          {me.role !== 'admin' && <button type="button" onClick={() => setRoleOpen(true)} className={smallBtn}>{L.change}</button>}
        </Item>
      </List>

      <Sheet open={!!open} onClose={() => { if (!busy) setOpen(null); }} title={open ? label[open] : ''}>
        {open && (
          <form onSubmit={save} noValidate>
            {about[open] && <p className="mb-4 text-[15px] leading-6 text-ink-muted">{about[open]}</p>}
            {open === 'bio'
              ? <textarea autoFocus aria-label={label.bio} value={value} maxLength={1000} rows={5} onChange={(e) => { setValue(e.target.value); setBad(''); }} className={cn(field, 'h-auto resize-none py-3 leading-6')} />
              : <input autoFocus aria-label={label[open]} type={open === 'email' ? 'email' : open === 'phoneNumber' ? 'tel' : 'text'} autoComplete={open === 'email' ? 'email' : open === 'phoneNumber' ? 'tel' : open === 'name' ? 'name' : 'off'} placeholder={open === 'phoneNumber' ? '+237 6 95 45 16 46' : ''} maxLength={LIMITS[open]?.[1] ?? 100} value={value} aria-invalid={!!bad} onChange={(e) => { setValue(e.target.value); setBad(''); }} className={field} />}
            {bad && <p role="alert" className="mt-2 text-[14px] text-destructive">{bad}</p>}
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setOpen(null)} disabled={!!busy} className={cn(quietBtn, 'flex-1')}>{t('settings.cancel')}</button>
              <button disabled={!!busy} className={cn(blackBtn, 'flex-1')}>{busy && <Loader className="text-current" />}{t('settings.save')}</button>
            </div>
          </form>
        )}
      </Sheet>

      <Sheet open={roleOpen} onClose={() => { if (!busy) setRoleOpen(false); }} title={L.role}>
        <p className="mb-4 text-[15px] leading-6 text-ink-muted">{L.roleSub}</p>
        <div className="space-y-3">
          {ROLES.map((r) => (
            <button key={r.id} type="button" disabled={!!busy} aria-pressed={r.role === me.role} onClick={() => void setRole(r.role)} className={cn('flex w-full items-center gap-4 rounded-[20px] border p-3.5 text-left transition-colors', r.role === me.role ? 'border-ink bg-surface-alt' : 'border-line hover:border-line-strong')}>
              <ArtIcon name={r.art} size={44} />
              <span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{t(`register.role_${r.id}_label`)}</span><span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{t(`register.role_${r.id}_desc`)}</span></span>
              {busy === r.role && <Loader className="text-current" />}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
