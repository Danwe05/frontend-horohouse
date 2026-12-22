'use client';

import React, { useState } from 'react';
import { UserRole } from '@/types/user';
import {
  CheckCircle,
  Home,
  Sparkles,
  Building2,
  Briefcase,
  Phone,
  Mail,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Edit2,
  Loader2,
  LucideIcon,
} from 'lucide-react';
import { authService, AuthTokens } from '@/lib/auth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface GoogleReviewStepProps {
  userProfile: {
    name: string;
    email: string | null;
    profilePicture: string | null;
  };
  role: UserRole;
  phone: string;
  onEditRole: () => void;
  onEditPhone: () => void;
  onComplete: (tokens: AuthTokens) => void;
}

const ROLE_INFO: Record<UserRole, { title: string; desc: string; icon: LucideIcon; color: string; bg: string }> = {
  registered_user: {
    title: 'Guest / Renter',
    desc: 'Browse, tour, and rent properties; book short-term stays.',
    icon: Home,
    color: 'text-blue-600',
    bg: 'bg-blue-50 border-blue-200',
  },
  host: {
    title: 'Short-Term Host',
    desc: 'List furnished stays for nightly/weekly bookings and manage guest inquiries.',
    icon: Sparkles,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 border-emerald-200',
  },
  landlord: {
    title: 'Property Owner / Landlord',
    desc: 'Manage long-term rentals, tenants, leases, and rent payments.',
    icon: Building2,
    color: 'text-purple-600',
    bg: 'bg-purple-50 border-purple-200',
  },
  agent: {
    title: 'Real Estate Agent',
    desc: 'Market listings on behalf of owners, handle client tours, and close leases.',
    icon: Briefcase,
    color: 'text-amber-600',
    bg: 'bg-amber-50 border-amber-200',
  },
  admin: {
    title: 'Administrator',
    desc: 'Platform administrator.',
    icon: ShieldCheck,
    color: 'text-gray-600',
    bg: 'bg-gray-50 border-gray-200',
  },
  guest: {
    title: 'Guest',
    desc: 'Guest explorer.',
    icon: Home,
    color: 'text-blue-600',
    bg: 'bg-blue-50 border-blue-200',
  },
  student: {
    title: 'Student',
    desc: 'Student housing member.',
    icon: Home,
    color: 'text-indigo-600',
    bg: 'bg-indigo-50 border-indigo-200',
  },
};

export function GoogleReviewStep({
  userProfile,
  role,
  phone,
  onEditRole,
  onEditPhone,
  onComplete,
}: GoogleReviewStepProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleMeta = ROLE_INFO[role] || ROLE_INFO.registered_user;
  const RoleIcon = roleMeta.icon;

  const handleFinalSubmit = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const tokens = await authService.completeOnboarding();
      onComplete(tokens);
    } catch (err: any) {
      console.error('Failed to complete onboarding:', err);
      setError(err.message || 'Failed to complete onboarding. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 mb-1">
          <CheckCircle className="w-3.5 h-3.5" />
          <span>Step 3 of 3 · Review & Confirmation</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
          Ready to launch your workspace!
        </h2>
        <p className="text-sm sm:text-base text-gray-600">
          Review your profile details below before finalizing your account. You can edit any details if needed.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm text-center">
          {error}
        </div>
      )}

      <div className="max-w-xl mx-auto space-y-4">
        {/* Google Identity Header Card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="w-14 h-14 border-2 border-white shadow-sm">
              <AvatarImage src={userProfile.profilePicture || ''} alt={userProfile.name} />
              <AvatarFallback className="bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-lg">
                {userProfile.name ? userProfile.name.charAt(0).toUpperCase() : 'U'}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-gray-900 text-lg leading-tight">
                  {userProfile.name}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-50 text-green-700 border border-green-200">
                  <ShieldCheck className="w-3 h-3" />
                  Google Verified
                </span>
              </div>
              {userProfile.email && (
                <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-0.5">
                  <Mail className="w-3.5 h-3.5 text-gray-400" />
                  <span>{userProfile.email}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Selected Role Card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Selected Role
            </span>
            <button
              type="button"
              onClick={onEditRole}
              disabled={isLoading}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              <Edit2 className="w-3 h-3" />
              Change
            </button>
          </div>

          <div className="flex items-start gap-3.5 pt-1">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${roleMeta.bg}`}>
              <RoleIcon className={`w-5 h-5 ${roleMeta.color}`} />
            </div>
            <div className="flex-1">
              <h4 className="font-semibold text-gray-900 text-base">{roleMeta.title}</h4>
              <p className="text-xs text-gray-600 mt-0.5">{roleMeta.desc}</p>
            </div>
          </div>
        </div>

        {/* Phone Number Card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Contact Phone Number
            </span>
            <button
              type="button"
              onClick={onEditPhone}
              disabled={isLoading}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              <Edit2 className="w-3 h-3" />
              Change
            </button>
          </div>

          <div className="flex items-center gap-3.5 pt-1">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gray-50 border border-gray-200 text-gray-700">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 font-mono text-base">{phone}</p>
              <p className="text-xs text-gray-500 mt-0.5">Primary contact number</p>
            </div>
          </div>
        </div>

        {/* Summary note */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-600 leading-relaxed text-center">
          By clicking <span className="font-semibold text-slate-800">Launch My Workspace</span>, you agree to the HoroHouse Terms of Service and Privacy Policy. You can modify your profile settings at any time in your dashboard.
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100 max-w-xl mx-auto">
        <button
          type="button"
          onClick={onEditPhone}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 active:scale-[0.98] transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={handleFinalSubmit}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 bg-[length:200%_auto] hover:bg-[right_center] text-white active:scale-[0.98] transition-all duration-300 shadow-lg shadow-blue-500/25 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Finalizing profile...</span>
            </>
          ) : (
            <>
              <span>Launch My Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
