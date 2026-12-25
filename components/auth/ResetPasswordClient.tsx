'use client';

import { Loader } from '@/components/brand/Loader';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Circle } from '@/components/icons';
import { AuthShell, BlackButton, ErrorLine, OutlineButton, PillInput, SwitchLine } from '@/components/auth/AuthShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppText } from '@/lib/app-text';
import { AuthError, authService } from '@/lib/auth';
import { cn } from '@/lib/utils';

function Reset() {
  const router = useRouter();
  const token = useSearchParams()?.get('token') ?? '';
  const { t } = useAppText();
  const { language } = useLanguage();
  const [state, setState] = useState<'checking' | 'expired' | 'form' | 'done'>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [bad, setBad] = useState<{ password?: string; again?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loginHref = `/${language}/auth/login`;

  useEffect(() => {
    let on = true;
    if (!token) { setState('expired'); return; }
    authService.validateResetToken(token)
      .then((r) => { if (!on) return; if (r.email) setEmail(r.email); setState(r.valid ? 'form' : 'expired'); })
      .catch(() => { if (on) setState('expired'); });
    return () => { on = false; };
  }, [token]);

  const long = password.length >= 8;
  const same = again.length > 0 && again === password;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const b = {
      password: !password ? t('auth.password_required') : !long ? t('auth.password_min_length') : password.length > 72 ? t('auth.password_max_length') : undefined,
      again: !again ? t('auth.password_required') : !same ? t('auth.passwords_must_match') : undefined,
    };
    setBad(b);
    if (b.password || b.again) return;
    setBusy(true); setError(null);
    try { await authService.resetPassword(token, password); setState('done'); } catch (err) {
      if (!(err instanceof AuthError)) setError(t('auth.network_error'));
      else if (err.status === 401) setState('expired');
      else setError(t(err.status === 429 ? 'auth.too_many_attempts' : 'auth.reset_failed'));
    } finally { setBusy(false); }
  };

  if (state === 'checking') {
    return <AuthShell art="lock" title={t('auth.validating_title')} subtitle={t('auth.validating_token')}><Loader size="large" className="mx-auto" /></AuthShell>;
  }
  if (state === 'expired') {
    return (
      <AuthShell scene art="clock" title={t('auth.link_expired_title')} subtitle={`${t('auth.invalid_reset_token')} ${t('auth.invalid_reset_token_sub')}`}>
        <div className="space-y-3">
          <BlackButton type="button" onClick={() => router.push(`/${language}/auth/forgot-password`)}>{t('auth.request_new_link')}</BlackButton>
          <OutlineButton onClick={() => router.push(loginHref)}>{t('auth.back_to_login2')}</OutlineButton>
        </div>
      </AuthShell>
    );
  }
  if (state === 'done') {
    return (
      <AuthShell scene art="shield" title={t('auth.password_updated_title')} subtitle={t('auth.password_reset_success_subtitle_devices')}>
        <BlackButton type="button" onClick={() => router.push(loginHref)}>{t('auth.log_in')}</BlackButton>
      </AuthShell>
    );
  }
  const rule = (ok: boolean, text: string) => (
    <li className={cn('flex items-center gap-2 text-[13px] font-medium', ok ? 'text-emerald-700' : 'text-ink-muted')}>{ok ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}{text}</li>
  );
  return (
    <AuthShell art="lock" title={t('auth.new_password_title')} subtitle={t('auth.reset_password_subtitle')}>
      <form noValidate onSubmit={submit} className="space-y-3">
        {email && <p className="mx-auto mb-2 w-fit max-w-full truncate rounded-full bg-surface-hover px-4 py-2 text-[13px] font-bold text-ink">{email}</p>}
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <PillInput id="newPassword" secret autoComplete="new-password" label={t('auth.new_password_label2')} value={password} error={bad.password} onChange={(e) => { setPassword(e.target.value); setBad({}); }} />
        <PillInput id="again" secret autoComplete="new-password" label={t('auth.confirm_password_label2')} value={again} error={bad.again} onChange={(e) => { setAgain(e.target.value); setBad({}); }} />
        <ul className="space-y-2 px-3 py-2">{rule(long, t('auth.rule_min_length'))}{rule(same, t('auth.rule_passwords_match'))}</ul>
        <ErrorLine text={error} />
        <BlackButton loading={busy}>{t('auth.reset_password_action2')}</BlackButton>
      </form>
      <SwitchLine text={t('auth.remember_password')} link={t('auth.log_in_here')} href={loginHref} />
    </AuthShell>
  );
}

export default function ResetPasswordClient() {
  return <Suspense fallback={<div className="min-h-screen bg-white md:bg-surface-alt" />}><Reset /></Suspense>;
}
