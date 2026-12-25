'use client';

// Sign up in the app's three steps: your details, who you are, your phone number.
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn } from '@/components/icons';
import { AuthShell, BlackButton, ErrorLine, GoogleButton, OrLine, PillInput, SwitchLine, TermsLine } from '@/components/auth/AuthShell';
import { PhoneStep, RoleStep, type SignUpRole } from '@/components/auth/SignUpSteps';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeFor, keepEmail, keepNext, needsSetup } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';
import { AuthError, authService } from '@/lib/auth';
import { safeRedirect } from '@/lib/safeRedirect';

type Fields = { name?: string; email?: string; password?: string; phone?: string };

function Register() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useAppText();
  const { language } = useLanguage();
  const { user, isAuthenticated, login } = useAuth();
  const next = safeRedirect(params?.get('redirect'), '');
  const loginHref = `/${language}/auth/login${next ? `?redirect=${encodeURIComponent(next)}` : ''}`;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<SignUpRole | null>(null);
  const [fields, setFields] = useState<Fields>({});
  const [taken, setTaken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  const joined = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (needsSetup(user as any)) { router.replace(`/${language}/onboarding/google`); return; }
    // A new student says where they study next (the app asks it on its Campus tab)
    router.replace(next || (joined.current && user.role === 'student' ? `/${language}/onboarding` : homeFor(user.role, language)));
  }, [isAuthenticated, user, next, language, router]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const clear = (k: keyof Fields) => setFields((f) => ({ ...f, [k]: undefined }));

  const details = async (e: React.FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    const bad: Fields = {
      name: first.trim() ? undefined : t('auth.first_name_required'),
      email: !mail ? t('auth.email_required') : !authService.isValidEmail(mail) ? t('auth.invalid_email') : undefined,
      password: !password ? t('auth.password_required') : password.length < 8 ? t('auth.password_min_length') : password.length > 72 ? t('auth.password_max_length') : undefined,
    };
    setFields(bad); setTaken(false); setError(null);
    if (bad.name || bad.email || bad.password) return;
    setBusy('email');
    try {
      const r = await authService.checkEmail(mail.toLowerCase());
      if (r.exists) {
        setTaken(true);
        setFields({ email: t(!r.hasPassword && r.hasGoogle ? 'auth.email_taken_google' : !r.hasPassword && r.hasApple ? 'auth.email_taken_apple' : 'auth.email_taken') });
        return;
      }
    } catch { /* offline or too many tries: the server checks again at the end */ } finally { setBusy(null); }
    setStep(2);
  };

  const finish = async (phoneNumber: string, code: string) => {
    setBusy('email'); setError(null);
    try {
      const tokens = await authService.registerWithEmail({ name: `${first.trim()} ${last.trim()}`.trim(), email: email.trim().toLowerCase(), password, phoneNumber, role: role! });
      // A wrong code never blocks signing up
      if (code) await authService.useReferral(code).catch(() => undefined);
      joined.current = true;
      login(tokens);
    } catch (err) {
      setBusy(null);
      if (!(err instanceof AuthError)) return setError(t('auth.network_error'));
      if (err.code === 'EMAIL_TAKEN') { setTaken(true); setFields({ email: t('auth.email_taken') }); return setStep(1); }
      if (err.code === 'PHONE_TAKEN' || err.status === 409) return setFields({ phone: t('auth.phone_taken') });
      setError(err.status === 429 ? t('auth.too_many_attempts') : err.message || t('auth.registration_failed'));
    }
  };

  const google = async () => {
    setBusy('google'); setError(null);
    keepNext(next);
    try { await authService.loginWithGoogle(); } catch { setBusy(null); setError(t('auth.google_failed')); }
  };

  if (step === 2) {
    return (
      <AuthShell title={t('register.welcome_title')} subtitle={t('register.role_subtitle')} onBack={() => setStep(1)} steps={{ current: 2, total: 3 }}>
        <RoleStep value={role} onChange={setRole} onNext={() => setStep(3)} />
      </AuthShell>
    );
  }
  if (step === 3) {
    return (
      <AuthShell art="phone" title={t('register.phone_title')} subtitle={t('register.phone_sub')} onBack={() => { setError(null); setStep(2); }} steps={{ current: 3, total: 3 }}>
        <PhoneStep onDone={finish} loading={busy === 'email'} error={error} phoneError={fields.phone} clearError={() => { clear('phone'); setError(null); }} />
      </AuthShell>
    );
  }
  return (
    <AuthShell title={t('register.create_account_title2')} steps={{ current: 1, total: 3 }}>
      <GoogleButton onClick={google} loading={busy === 'google'} />
      <OrLine />
      <form onSubmit={details} noValidate className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PillInput id="firstName" autoComplete="given-name" label={t('auth.first_name')} value={first} error={fields.name} onChange={(e) => { setFirst(e.target.value); clear('name'); }} />
          <PillInput id="lastName" autoComplete="family-name" label={t('auth.last_name')} value={last} onChange={(e) => setLast(e.target.value)} />
        </div>
        <PillInput id="email" type="email" autoComplete="email" label={t('auth.email_label')} value={email} error={fields.email} onChange={(e) => { setEmail(e.target.value); setTaken(false); clear('email'); }} />
        <PillInput id="password" secret autoComplete="new-password" label={t('auth.password_placeholder_new2')} value={password} error={fields.password} onChange={(e) => { setPassword(e.target.value); clear('password'); }} />
        {taken && (
          <button type="button" onClick={() => { keepEmail(email); router.push(loginHref); }} className="flex w-full items-center justify-center gap-2 py-1 text-[14px] font-bold text-ink underline underline-offset-4"><LogIn className="h-4 w-4" />{t('auth.log_in_instead')}</button>
        )}
        <ErrorLine text={error} />
        <BlackButton loading={busy === 'email'}>{t('register.create_account_btn')}</BlackButton>
        <div className="pt-1"><TermsLine /></div>
      </form>
      <SwitchLine text={t('auth.already_have_account')} link={t('auth.log_in_here')} href={loginHref} />
    </AuthShell>
  );
}

export default function RegisterClient() {
  return <Suspense fallback={<div className="min-h-screen bg-white md:bg-surface-alt" />}><Register /></Suspense>;
}
