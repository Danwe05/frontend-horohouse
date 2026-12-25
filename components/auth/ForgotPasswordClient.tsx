'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from '@/components/icons';
import { AuthShell, BlackButton, ErrorLine, OutlineButton, PillInput, SwitchLine } from '@/components/auth/AuthShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { keepEmail, takeEmail } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';
import { AuthError, authService } from '@/lib/auth';

export default function ForgotPasswordClient() {
  const router = useRouter();
  const { t } = useAppText();
  const { language } = useLanguage();
  const [email, setEmail] = useState('');
  const [bad, setBad] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const loginHref = `/${language}/auth/login`;

  useEffect(() => { const typed = takeEmail(); if (typed) setEmail(typed); }, []);
  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);

  const send = async () => {
    const mail = email.trim().toLowerCase();
    if (!mail || !authService.isValidEmail(mail)) { setBad(t(mail ? 'auth.invalid_email' : 'auth.email_required')); return; }
    setBusy(true); setError(null);
    try {
      await authService.requestPasswordReset(mail);
      setSent(true); setWait(60);
    } catch (err) {
      // Never say whether the email has an account: only limits and network problems are reported
      if (!(err instanceof AuthError)) setError(t('auth.network_error'));
      else if (err.status === 429) setError(t('auth.too_many_attempts'));
      else { setSent(true); setWait(60); }
    } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <AuthShell scene art="mail" title={t('auth.email_sent_title')} subtitle={t('auth.email_sent_subtitle_safe')} onBack={() => setSent(false)}>
        <p className="mx-auto mb-4 flex w-fit max-w-full items-center gap-2 rounded-full bg-surface-hover px-5 py-2.5 text-[14px] font-bold text-ink"><Check className="h-4 w-4 shrink-0 text-emerald-600" /><span className="truncate">{email.trim()}</span></p>
        <p className="mb-6 text-center text-[14px] leading-relaxed text-ink-muted">{t('auth.email_sent_hint')}</p>
        <div className="space-y-3">
          <ErrorLine text={error} />
          <BlackButton type="button" onClick={() => { keepEmail(email); router.push(loginHref); }}>{t('auth.back_to_login2')}</BlackButton>
          <OutlineButton onClick={send} loading={busy} disabled={wait > 0}>{wait > 0 ? t('auth.resend_in', { seconds: wait }) : t('auth.resend_email2')}</OutlineButton>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell art="lock" title={t('auth.forgot_password_title2')} subtitle={t('auth.forgot_password_subtitle')} onBack={() => router.push(loginHref)}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); send(); }} className="space-y-4">
        <PillInput id="email" type="email" autoComplete="email" label={t('auth.email_label')} value={email} error={bad} onChange={(e) => { setEmail(e.target.value); setBad(''); }} />
        <ErrorLine text={error} />
        <BlackButton loading={busy}>{t('auth.send_reset_link2')}</BlackButton>
      </form>
      <SwitchLine text={t('auth.remember_password')} link={t('auth.log_in_here')} href={loginHref} />
    </AuthShell>
  );
}
