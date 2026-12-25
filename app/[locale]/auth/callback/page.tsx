'use client';

import { Loader } from '@/components/brand/Loader';
import { COOKIE_AUTH, COOKIE_MARKER } from '@/lib/authMode';
import React, { useEffect, useRef, useState, Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { AuthShell, BlackButton } from '@/components/auth/AuthShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeFor, takeNext } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';
import { useAuth } from '@/contexts/AuthContext';

// Optimize JWT decoding - moved outside component
const decodeJWT = (token: string) => {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(
    Array.from(atob(base64))
      .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  );
  return JSON.parse(jsonPayload);
};

// Batch localStorage operations
const storeAuthData = (token: string, refreshToken: string, user: any) => {
  const updates = {
    accessToken: token,
    refreshToken: refreshToken,
    user: JSON.stringify(user),
    skipVerification: 'true' // CRITICAL: Skip token verification in AuthContext
  };

  Object.entries(updates).forEach(([key, value]) => {
    localStorage.setItem(key, value);
  });
};

const AuthCallbackContent = () => {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const { t } = useAppText();
  const { language } = useLanguage();
  // The code works once, and cleaning the address below would run this again without it
  const started = useRef(false);

  // Memoize search params to avoid unnecessary re-renders
  // Only a one-time code arrives here; tokens in the URL are ignored (a crafted link
  // could otherwise sign a visitor into someone else's account)
  const authParams = useMemo(() => ({
    code: searchParams.get('code'),
    error: searchParams.get('error'),
  }), [searchParams]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const handleCallback = async () => {
      const { code, error } = authParams;

      // Early returns for error cases
      if (error) {
        console.error('❌ Authentication error from server:', error);
        setStatus('error');
        setTimeout(() => router.push(`/${language}/auth/login`), 4000);
        return;
      }

      // Swap the code (with the verifier this tab kept) for tokens
      const verifier = typeof window !== 'undefined' ? sessionStorage.getItem('hh_oauth_verifier') : null;
      if (typeof window !== 'undefined') window.history.replaceState(null, '', window.location.pathname);
      if (!code || !verifier) {
        setStatus('error');
        setTimeout(() => router.push(`/${language}/auth/login`), 4000);
        return;
      }
      let token: string, refreshToken: string, isNewUser: string | null, onboardingStatus: string | null;
      let exchangedUser: any = null;
      try {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
        const res = await fetch(`${apiBase}/auth/google/exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ code, codeVerifier: verifier }),
        });
        sessionStorage.removeItem('hh_oauth_verifier');
        const data = await res.json().catch(() => ({}));
        const cookieSession = COOKIE_AUTH && data?.cookieSession;
        if (!res.ok || (!cookieSession && (!data?.accessToken || !data?.refreshToken))) throw new Error(data?.message || 'exchange failed');
        // Cookie mode: the session is in httpOnly cookies; only the marker is kept here
        token = cookieSession ? COOKIE_MARKER : data.accessToken;
        refreshToken = cookieSession ? '' : data.refreshToken;
        exchangedUser = data.user ?? null;
        isNewUser = data.isNewUser ? 'true' : null;
        onboardingStatus = data.onboardingStatus ?? null;
      } catch (exchangeError: any) {
        setStatus('error');
        setTimeout(() => router.push(`/${language}/auth/login`), 4000);
        return;
      }

      try {
        // Decode token
        const payload = token === COOKIE_MARKER
          ? { ...(exchangedUser ?? {}), sub: exchangedUser?._id ?? exchangedUser?.id }
          : decodeJWT(token);

        // Determine onboarding status
        const resolvedOnboardingStatus =
          onboardingStatus || payload.onboardingStatus || (isNewUser === 'true' ? 'not_started' : 'completed');

        // Create user object - streamlined
        const userFromToken = {
          id: payload.sub || payload.id || payload.userId,
          email: payload.email,
          phoneNumber: payload.phoneNumber || payload.phone,
          role: payload.role || 'user',
          name: payload.name || payload.email?.split('@')[0] || 'User',
          emailVerified: payload.emailVerified ?? false,
          phoneVerified: payload.phoneVerified ?? false,
          onboardingCompleted: payload.onboardingCompleted ?? (resolvedOnboardingStatus === 'completed'),
          onboardingStatus: resolvedOnboardingStatus,
          profilePicture: payload.profilePicture || payload.picture,
          googleId: payload.googleId,
        };

        // CRITICAL: Store auth data with skipVerification flag
        // This tells AuthContext to skip token expiration checks on next mount
        storeAuthData(token, refreshToken, userFromToken);

        // Update auth context - this only sets user state, tokens already stored
        login({
          accessToken: token,
          refreshToken: refreshToken,
          isNewUser: isNewUser === 'true',
          onboardingStatus: resolvedOnboardingStatus,
          user: userFromToken
        });

        setStatus('success');

        // Determine target route based on onboarding completion
        const isPlaceholderPhone =
          !userFromToken.phoneNumber ||
          userFromToken.phoneNumber.startsWith('google_') ||
          userFromToken.phoneNumber.startsWith('temp_');

        const needsOnboarding =
          isNewUser === 'true' ||
          (resolvedOnboardingStatus && resolvedOnboardingStatus !== 'completed') ||
          !userFromToken.onboardingCompleted ||
          isPlaceholderPhone;
        const targetDestination = needsOnboarding
          ? `/${language}/onboarding/google`
          : takeNext() || homeFor(userFromToken.role, language);

        setTimeout(() => {
          window.location.href = targetDestination;
        }, 500);

      } catch (decodeError) {
        console.error('💥 Token decode error:', decodeError);
        setStatus('error');
        setTimeout(() => router.push(`/${language}/auth/login`), 4000);
      }
    };

    handleCallback();
  }, [authParams, router, login, language]);

  return (
    <AuthShell scene={status !== 'loading'} art={status === 'error' ? 'lock' : 'key'} title={t(status === 'loading' ? 'auth.validating_title' : status === 'success' ? 'auth.login_title_short' : 'auth.google_failed')} subtitle={status === 'error' ? undefined : t('auth.logging_in')}>
      {status === 'error'
        ? <BlackButton type="button" onClick={() => router.push(`/${language}/auth/login`)}>{t('auth.back_to_login2')}</BlackButton>
        : <Loader size="large" className="mx-auto" />}
    </AuthShell>
  );
};

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white md:bg-surface-alt" />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
