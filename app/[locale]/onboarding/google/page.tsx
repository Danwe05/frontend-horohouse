'use client';

// After "Continue with Google": the same two last steps as signing up with an email (role, phone)
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { PhoneStep, RoleStep, isSignUpRole, type SignUpRole } from '@/components/auth/SignUpSteps';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeFor, needsSetup, takeNext } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';
import { AuthError, authService } from '@/lib/auth';

export default function GoogleOnboardingPage() {
  const router = useRouter();
  const { t } = useAppText();
  const { language } = useLanguage();
  const { user, isAuthenticated, isLoading, login, logout, refreshAuth } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<SignUpRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (isLoading || done) return;
    if (!isAuthenticated) router.replace(`/${language}/auth/login`);
    else if (!needsSetup(user as any)) router.replace(homeFor(user?.role, language));
  }, [isAuthenticated, isLoading, user, done, router, language]);
  // Coming back later: the role chosen last time is still there
  useEffect(() => {
    if (!isAuthenticated) return;
    let on = true;
    authService.getOnboardingStatus().then((s) => { if (on && s && s.onboardingStatus !== 'not_started' && isSignUpRole(s.role)) setRole((r) => r ?? (s.role as SignUpRole)); });
    return () => { on = false; };
  }, [isAuthenticated]);

  const leave = (r: string | undefined) => {
    setDone(true);
    router.replace(takeNext() || (r === 'student' ? `/${language}/onboarding` : homeFor(r, language)));
  };
  const finish = async (phoneNumber: string, code: string) => {
    setBusy(true); setError(null);
    try {
      await authService.selectOnboardingRole(role!);
      await authService.setOnboardingPhone(phoneNumber);
      const tokens = await authService.completeOnboarding();
      if (code) await authService.useReferral(code).catch(() => undefined);
      setDone(true);
      login(tokens);
      leave(tokens.user?.role ?? role!);
    } catch (err) {
      setBusy(false);
      if (!(err instanceof AuthError)) return setError(t('auth.network_error'));
      if (err.status === 409) return setPhoneError(t('auth.phone_taken'));
      if (err.status === 429) return setError(t('auth.too_many_attempts'));
      // Finished in another tab: read the account again, the page then moves on by itself
      if (err.status === 400 && /already completed/i.test(err.message)) { await refreshAuth(); return setError(t('register.onboarding_mismatch')); }
      setError(t('auth.server_error'));
    }
  };

  if (isLoading || !isAuthenticated) return <div className="min-h-screen bg-white md:bg-surface-alt" />;
  if (step === 1) {
    const first = user?.name?.split(' ')[0];
    return (
      <AuthShell title={first ? t('register.welcome_name', { name: first }) : t('register.welcome_title')} subtitle={t('register.role_subtitle')} steps={{ current: 1, total: 2 }}>
        <RoleStep value={role} onChange={setRole} onNext={() => setStep(2)} />
        <button type="button" onClick={() => logout()} className="mx-auto mt-5 block text-[14px] font-medium text-ink-muted underline underline-offset-4 hover:text-ink">{t('register.stop')}</button>
      </AuthShell>
    );
  }
  return (
    <AuthShell art="phone" title={t('register.phone_title')} subtitle={t('register.phone_sub')} onBack={() => { setError(null); setStep(1); }} steps={{ current: 2, total: 2 }}>
      <PhoneStep onDone={finish} loading={busy} error={error} phoneError={phoneError} clearError={() => { setPhoneError(''); setError(null); }} />
    </AuthShell>
  );
}
