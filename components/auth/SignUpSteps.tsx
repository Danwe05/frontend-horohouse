'use client';

// The last two steps of signing up, the same with an email or with Google: who you are, then your phone.
import { Select } from '@/components/ui/controls';
import { useState } from 'react';
import { ChevronDown } from '@/components/icons';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { BlackButton, ErrorLine, PillInput, TermsLine } from '@/components/auth/AuthShell';
import { useAppText } from '@/lib/app-text';
import { COUNTRIES, DEFAULT_COUNTRY } from '@/lib/countries';
import { cn } from '@/lib/utils';

export type SignUpRole = 'registered_user' | 'student' | 'agent' | 'host' | 'landlord';
export const ROLES: { id: string; role: SignUpRole; art: ArtName }[] = [
  { id: 'user', role: 'registered_user', art: 'house' },
  { id: 'student', role: 'student', art: 'cap' },
  { id: 'agent', role: 'agent', art: 'briefcase' },
  { id: 'host', role: 'host', art: 'key' },
  { id: 'landlord', role: 'landlord', art: 'building' },
];
export const isSignUpRole = (r: unknown): r is SignUpRole => ROLES.some((x) => x.role === r);

export function RoleStep({ value, onChange, onNext }: { value: SignUpRole | null; onChange: (r: SignUpRole) => void; onNext: () => void }) {
  const { t } = useAppText();
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (value) onNext(); }}>
      <div role="radiogroup" aria-label={t('register.role_subtitle')} className="space-y-3">
        {ROLES.map((r) => {
          const on = value === r.role;
          return (
            <label key={r.id} className={cn('flex cursor-pointer items-center gap-4 rounded-[20px] border p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink', on ? 'border-ink bg-surface-alt' : 'border-line hover:border-line-strong')}>
              <input type="radio" name="role" value={r.role} checked={on} onChange={() => onChange(r.role)} className="sr-only" />
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface-hover"><ArtIcon name={r.art} size={40} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-ink">{t(`register.role_${r.id}_label`)}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{t(`register.role_${r.id}_desc`)}</span>
              </span>
              <span className={cn('flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px]', on ? 'border-ink' : 'border-line-strong')}>{on && <span className="h-3 w-3 rounded-full bg-ink" />}</span>
            </label>
          );
        })}
      </div>
      <BlackButton disabled={!value} className="mt-6">{t('auth.continue')}</BlackButton>
    </form>
  );
}

/** Gives the number with its country code ("+2376…"). `code` is the ambassador's, if any. */
export function PhoneStep({ onDone, loading, error, phoneError, clearError, askCode = true, submitLabel }: {
  onDone: (phone: string, code: string) => void; loading: boolean; error?: string | null; phoneError?: string; clearError: () => void; askCode?: boolean; submitLabel?: string;
}) {
  const { t } = useAppText();
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [bad, setBad] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = phone.trim();
    if (!raw) { setBad(t('auth.phone_required')); return; }
    const full = raw.startsWith('+') ? `+${raw.replace(/\D/g, '')}` : `${country.dialCode.replace(/[^\d+]/g, '')}${raw.replace(/\D/g, '').replace(/^0+/, '')}`;
    if (!/^\+[1-9]\d{7,14}$/.test(full)) { setBad(t('auth.invalid_phone')); return; }
    onDone(full, code.trim());
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <PillInput
        id="phone" type="tel" autoComplete="tel-national" inputMode="tel" autoFocus label={t('auth.phone_label')} placeholder={country.placeholder || t('auth.phone_placeholder')}
        value={phone} onChange={(e) => { setPhone(e.target.value); setBad(''); clearError(); }} maxLength={20} error={bad || phoneError}
        left={(
          <span className="relative mr-3 flex shrink-0 items-center gap-1.5 border-r border-line-strong pr-3 text-[16px] font-medium text-ink">
            <span className="text-[13px] font-semibold text-ink-muted">{country.code}</span>{country.dialCode}<ChevronDown className="h-4 w-4 text-ink-muted" />
            <Select bare aria-label={t('register.select_country')} value={country.code} onChange={(e) => setCountry(COUNTRIES.find((c) => c.code === e.target.value) ?? DEFAULT_COUNTRY)} className="absolute inset-0 h-full w-full min-w-[150px] cursor-pointer opacity-0">
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.dialCode})</option>)}
            </Select>
          </span>
        )}
      />
      {askCode && <PillInput id="ambassador" showLabel label={t('referral.signup_label')} placeholder={t('referral.signup_placeholder')} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} autoComplete="off" />}
      <ErrorLine text={error} />
      <BlackButton loading={loading}>{submitLabel ?? t('register.agree_and_continue')}</BlackButton>
      {!submitLabel && <TermsLine />}
    </form>
  );
}
