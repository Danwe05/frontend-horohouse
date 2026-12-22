'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { GoogleOnboardingFlow } from '@/components/onboarding/GoogleOnboardingFlow';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export default function GoogleOnboardingPage() {
  const router = useRouter();
  const { isAuthenticated, user, isLoading } = useAuth();
  const { language } = useLanguage();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        const locale = language || 'en';
        router.replace(`/${locale}/auth/login?redirect=/onboarding/google`);
        return;
      }

      // If user has already completed onboarding, redirect to dashboard
      if (user?.onboardingCompleted || user?.onboardingStatus === 'completed') {
        const locale = language || 'en';
        router.replace(`/${locale}/dashboard`);
        return;
      }

      setIsReady(true);
    }
  }, [isAuthenticated, user, isLoading, router, language]);

  if (isLoading || !isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center flex flex-col items-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mb-4 stroke-[2.5]" />
          <p className="text-sm font-semibold text-gray-700">Loading your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/20 to-indigo-50/30">
      <GoogleOnboardingFlow />
    </div>
  );
}
