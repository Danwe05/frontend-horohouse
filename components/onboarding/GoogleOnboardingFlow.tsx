'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { authService, AuthTokens } from '@/lib/auth';
import { UserRole, OnboardingStatus } from '@/types/user';
import { GoogleRoleStep } from './steps/GoogleRoleStep';
import { GooglePhoneStep } from './steps/GooglePhoneStep';
import { GoogleReviewStep } from './steps/GoogleReviewStep';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  LogOut,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

const STEPS = [
  { id: 1, title: 'Choose Role', short: 'Role' },
  { id: 2, title: 'Phone Number', short: 'Phone' },
  { id: 3, title: 'Review & Finish', short: 'Review' },
];

export function GoogleOnboardingFlow() {
  const router = useRouter();
  const { user, login, logout } = useAuth();
  const { language } = useLanguage();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isInitializing, setIsInitializing] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRole>('registered_user');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [userProfile, setUserProfile] = useState<{
    name: string;
    email: string | null;
    profilePicture: string | null;
  }>({
    name: user?.name || 'User',
    email: user?.email || null,
    profilePicture: user?.profilePicture || null,
  });
  const [isCompleted, setIsCompleted] = useState(false);

  // Resume state from backend on mount
  useEffect(() => {
    let isMounted = true;

    async function loadStatus() {
      try {
        const status = await authService.getOnboardingStatus();
        if (!isMounted) return;

        if (status) {
          setUserProfile({
            name: status.name || user?.name || 'User',
            email: status.email || user?.email || null,
            profilePicture: status.profilePicture || user?.profilePicture || null,
          });

          if (status.role) {
            setSelectedRole(status.role as UserRole);
          }

          if (status.phoneNumber) {
            setPhoneNumber(status.phoneNumber);
          }

          // Resume step based on persisted onboarding status
          if (status.onboardingStatus === 'completed') {
            router.replace(`/${language || 'en'}/dashboard`);
            return;
          } else if (status.onboardingStatus === 'phone_provided') {
            setCurrentStep(3);
          } else if (status.onboardingStatus === 'role_selected') {
            setCurrentStep(2);
          } else {
            setCurrentStep(1);
          }
        }
      } catch (err) {
        console.error('Failed to load onboarding status:', err);
      } finally {
        if (isMounted) setIsInitializing(false);
      }
    }

    loadStatus();

    return () => {
      isMounted = false;
    };
  }, [user, router, language]);

  const handleRoleSelected = (role: UserRole) => {
    setSelectedRole(role);
    setCurrentStep(2);
  };

  const handlePhoneSaved = (phone: string) => {
    setPhoneNumber(phone);
    setCurrentStep(3);
  };

  const handleOnboardingCompleted = (tokens: AuthTokens) => {
    setIsCompleted(true);
    login(tokens);

    // Short celebratory transition before routing to dashboard
    setTimeout(() => {
      const targetLocale = language || 'en';
      window.location.href = `/${targetLocale}/dashboard`;
    }, 1500);
  };

  if (isInitializing) {
    return (
      <div className="min-h-[480px] flex flex-col items-center justify-center p-8">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600 mb-4" />
        <p className="text-base font-semibold text-gray-800">
          Loading your onboarding workspace...
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Checking your profile status
        </p>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center p-8 text-center animate-in fade-in zoom-in duration-300">
        <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-6 shadow-md shadow-emerald-500/20">
          <Sparkles className="w-10 h-10 animate-bounce" />
        </div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          Welcome to HoroHouse!
        </h2>
        <p className="text-gray-600 max-w-md mx-auto text-sm sm:text-base mb-6">
          Your profile setup is complete. Redirecting you to your personalized workspace...
        </p>
        <div className="flex items-center gap-2 text-sm text-blue-600 font-semibold">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Opening dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Top Bar with brand & user signout */}
      <div className="flex items-center justify-between pb-6 mb-8 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <a href={`/${language || 'en'}`} className="flex items-center gap-2.5">
            <img src="/horohouse.png" alt="HoroHouse" className="h-9 w-9 object-contain" />
            <span className="font-extrabold text-xl tracking-tight text-gray-900">
              HoroHouse
            </span>
          </a>
          <span className="text-xs text-gray-300 font-bold hidden sm:inline">|</span>
          <span className="text-xs font-semibold text-gray-500 hidden sm:inline">
            Account Setup
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-semibold text-gray-900 leading-tight">
              {userProfile.name}
            </p>
            <p className="text-[11px] text-gray-500">{userProfile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:text-red-600 hover:bg-red-50 border border-gray-200 hover:border-red-200 transition-colors"
            title="Sign out and switch accounts"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Stepper Progress Bar */}
      <div className="mb-10 max-w-xl mx-auto">
        <div className="flex items-center justify-between relative">
          {/* Connector Line behind steps */}
          <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-gray-200 -translate-y-1/2 z-0" />
          <div
            className="absolute top-1/2 left-0 h-0.5 bg-blue-600 -translate-y-1/2 z-0 transition-all duration-500 ease-out"
            style={{
              width: currentStep === 1 ? '0%' : currentStep === 2 ? '50%' : '100%',
            }}
          />

          {STEPS.map((step) => {
            const isDone = currentStep > step.id;
            const isCurrent = currentStep === step.id;

            return (
              <div key={step.id} className="relative z-10 flex flex-col items-center">
                <button
                  type="button"
                  disabled={!isDone}
                  onClick={() => {
                    if (isDone) setCurrentStep(step.id);
                  }}
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 shadow-sm',
                    isDone
                      ? 'bg-blue-600 text-white cursor-pointer hover:bg-blue-700'
                      : isCurrent
                      ? 'bg-white text-blue-600 border-2 border-blue-600 ring-4 ring-blue-500/15'
                      : 'bg-white text-gray-400 border-2 border-gray-200 cursor-not-allowed'
                  )}
                >
                  {isDone ? <Check className="w-5 h-5 stroke-[3]" /> : step.id}
                </button>
                <span
                  className={cn(
                    'text-xs font-semibold mt-2 transition-colors',
                    isCurrent
                      ? 'text-blue-600'
                      : isDone
                      ? 'text-gray-800'
                      : 'text-gray-400'
                  )}
                >
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content Container */}
      <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-10 shadow-sm relative overflow-hidden">
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.2 }}
            >
              <GoogleRoleStep
                initialRole={selectedRole}
                onRoleSelected={handleRoleSelected}
              />
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.2 }}
            >
              <GooglePhoneStep
                initialPhone={phoneNumber}
                onBack={() => setCurrentStep(1)}
                onPhoneSaved={handlePhoneSaved}
              />
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.2 }}
            >
              <GoogleReviewStep
                userProfile={userProfile}
                role={selectedRole}
                phone={phoneNumber}
                onEditRole={() => setCurrentStep(1)}
                onEditPhone={() => setCurrentStep(2)}
                onComplete={handleOnboardingCompleted}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
