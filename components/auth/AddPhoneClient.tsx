'use client';

// For older accounts that still have no phone number
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { PhoneStep } from '@/components/auth/SignUpSteps';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeFor } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';
import { AuthError, authService } from '@/lib/auth';

export default function AddPhoneClient() {
  const router = useRouter();
  const { t } = useAppText();
  const { language } = useLanguage();
  const { user, isLoading, refreshAuth } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState('');

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace(`/${language}/auth/login`);
    else if (user.phoneNumber && !/^(google|temp)_/.test(user.phoneNumber)) router.replace(homeFor(user.role, language));
  }, [user, isLoading, router, language]);

  const save = async (phoneNumber: string) => {
    setBusy(true); setError(null);
    try { await authService.updateMyProfile({ phoneNumber }); await refreshAuth(); } catch (err) {
      if (!(err instanceof AuthError)) setError(t('auth.network_error'));
      else if (err.status === 409) setTaken(t('auth.phone_taken'));
      else setError(t('auth.server_error'));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell art="phone" title={t('register.phone_title')} subtitle={t('register.phone_sub')} onBack={() => router.push(homeFor(user?.role, language))}>
      <PhoneStep onDone={save} loading={busy} error={error} phoneError={taken} clearError={() => { setTaken(''); setError(null); }} askCode={false} submitLabel={t('auth.continue')} />
    </AuthShell>
  );
}
