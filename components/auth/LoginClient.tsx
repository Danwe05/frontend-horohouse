'use client';

// Log in: the app's screen (Google, or email and password) with its wording and its messages.
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell, BlackButton, ErrorLine, GoogleButton, OrLine, PillInput, SwitchLine } from '@/components/auth/AuthShell';
import { Loader } from '@/components/brand/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeFor, keepEmail, keepNext, needsSetup, takeEmail } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';
import { AuthError, authService } from '@/lib/auth';
import { safeRedirect } from '@/lib/safeRedirect';

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useAppText();
  const { language } = useLanguage();
  const { user, isAuthenticated, isLoading, login } = useAuth();
  const [stuck, setStuck] = useState(false); // signed in, but our server couldn't confirm it
  const next = safeRedirect(params?.get('redirect'), '');
  const googleFailed = params?.get('error') === 'oauth_failed';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fields, setFields] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [suggestGoogle, setSuggestGoogle] = useState(false);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);

  useEffect(() => { const typed = takeEmail(); if (typed) setEmail(typed); }, []);
  useEffect(() => { if (googleFailed) setError(t('auth.google_failed')); }, [googleFailed, t]);
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const to = needsSetup(user as any) ? `/${language}/onboarding/google` : next || homeFor(user.role, language);
    if (!/\/dashboard(\/|\?|$)/.test(to)) { router.replace(to); return; }
    // The dashboard only opens once our server knows the person too (its cookie may have run out).
    // A full page load, so nothing kept from before signing in is shown.
    let on = true;
    void authService.confirmAccess().then((who) => {
      if (!on) return;
      if (who) window.location.replace(to);
      else { setStuck(true); setBusy(null); setError(t('auth.network_error')); }
    });
    return () => { on = false; };
  }, [isAuthenticated, user?.id, next, language, router]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    const bad = {
      email: !mail ? t('auth.email_required') : !authService.isValidEmail(mail) ? t('auth.invalid_email') : undefined,
      password: !password ? t('auth.password_required') : undefined,
    };
    setFields(bad);
    if (bad.email || bad.password) return;
    setBusy('email'); setError(null); setSuggestGoogle(false);
    try {
      login(await authService.loginWithEmail(mail.toLowerCase(), password));
    } catch (err) {
      setBusy(null);
      if (!(err instanceof AuthError)) return setError(t('auth.network_error'));
      if (err.code === 'USE_GOOGLE') { setSuggestGoogle(true); return setError(t('auth.use_google')); }
      if (err.code === 'USE_APPLE') return setError(t('auth.use_apple_elsewhere'));
      if (err.code === 'ACCOUNT_DEACTIVATED') return setError(t('auth.account_deactivated'));
      if (err.status === 429) return setError(t('auth.too_many_attempts'));
      setError(t(err.status === 401 || err.status === 400 ? 'auth.invalid_credentials' : 'auth.server_error'));
    }
  };

  const google = async () => {
    setBusy('google'); setError(null);
    keepNext(next);
    try { await authService.loginWithGoogle(); } catch { setBusy(null); setError(t('auth.google_failed')); }
  };

  // Not known yet, or already signed in and on the way: no login form
  if (isLoading || (isAuthenticated && !stuck)) return <div className="flex min-h-[100dvh] items-center justify-center bg-white"><Loader size="large" /></div>;

  return (
    <AuthShell art="house" title={t('auth.login_title_short')}>
      <GoogleButton onClick={google} loading={busy === 'google'} highlight={suggestGoogle} />
      <OrLine />
      <form onSubmit={submit} noValidate className="space-y-3">
        <PillInput id="email" type="email" autoComplete="username" label={t('auth.email_label')} value={email} error={fields.email}
          onChange={(e) => { setEmail(e.target.value); setFields((f) => ({ ...f, email: undefined })); }} />
        <PillInput id="password" secret autoComplete="current-password" label={t('auth.password_label')} value={password} error={fields.password}
          onChange={(e) => { setPassword(e.target.value); setFields((f) => ({ ...f, password: undefined })); }} />
        <div className="pb-1 pr-2 text-right">
          <Link href={`/${language}/auth/forgot-password`} onClick={() => keepEmail(email)} className="text-[14px] font-medium text-ink underline underline-offset-4">{t('auth.forgot_password')}</Link>
        </div>
        <ErrorLine text={error} />
        <BlackButton loading={busy === 'email'}>{t('auth.log_in')}</BlackButton>
      </form>
      <SwitchLine text={t('auth.no_account')} link={t('auth.sign_up_here')} href={`/${language}/auth/register${next ? `?redirect=${encodeURIComponent(next)}` : ''}`} />
    </AuthShell>
  );
}

export default function LoginClient() {
  return <Suspense fallback={<div className="min-h-screen bg-white md:bg-surface-alt" />}><Login /></Suspense>;
}
