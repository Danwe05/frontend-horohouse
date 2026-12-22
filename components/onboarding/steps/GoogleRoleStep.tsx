'use client';

import React, { useState } from 'react';
import { UserRole } from '@/types/user';
import {
  Home,
  Sparkles,
  Building2,
  Briefcase,
  Check,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { authService } from '@/lib/auth';

interface RoleOption {
  role: UserRole;
  title: string;
  badge: string;
  badgeColor: string;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  tagline: string;
  description: string;
  highlights: string[];
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: 'registered_user',
    title: 'Guest / Renter',
    badge: 'Popular',
    badgeColor: 'bg-blue-100 text-blue-700 border-blue-200',
    icon: Home,
    iconBg: 'bg-blue-50 text-blue-600',
    iconColor: 'text-blue-600',
    tagline: 'Looking to rent or stay',
    description: 'Find, tour, and rent long-term homes or book verified short-term stays with peace of mind.',
    highlights: [
      'Browse curated & verified properties',
      'Schedule tours & instant bookings',
      'Direct messaging with verified hosts',
    ],
  },
  {
    role: 'host',
    title: 'Short-Term Host',
    badge: 'Earn Income',
    badgeColor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    icon: Sparkles,
    iconBg: 'bg-emerald-50 text-emerald-600',
    iconColor: 'text-emerald-600',
    tagline: 'Airbnb-style stays',
    description: 'Host guests in your furnished apartment, villa, or boutique stay for nightly & weekly bookings.',
    highlights: [
      'Flexible calendar & nightly pricing',
      'Instant book or booking requests',
      'Superhost tier & automated payouts',
    ],
  },
  {
    role: 'landlord',
    title: 'Property Owner / Landlord',
    badge: 'Long-Term',
    badgeColor: 'bg-purple-100 text-purple-700 border-purple-200',
    icon: Building2,
    iconBg: 'bg-purple-50 text-purple-600',
    iconColor: 'text-purple-600',
    tagline: 'Long-term rentals',
    description: 'Manage long-term rental properties, tenant leases, monthly rents, and occupancy tracking.',
    highlights: [
      'Digital tenant leases & renewals',
      'Automated rent tracking & ledger',
      'Maintenance & vacancy metrics',
    ],
  },
  {
    role: 'agent',
    title: 'Real Estate Agent',
    badge: 'Professional',
    badgeColor: 'bg-amber-100 text-amber-700 border-amber-200',
    icon: Briefcase,
    iconBg: 'bg-amber-50 text-amber-600',
    iconColor: 'text-amber-600',
    tagline: 'Portfolio & clients',
    description: 'Represent multiple owners, market verified listings, schedule client tours, and close deals.',
    highlights: [
      'Multi-owner listing management',
      'Lead capture & tour scheduling',
      'Performance analytics & inquiries',
    ],
  },
];

interface GoogleRoleStepProps {
  initialRole?: UserRole;
  onRoleSelected: (role: UserRole) => void;
}

export function GoogleRoleStep({ initialRole = 'registered_user', onRoleSelected }: GoogleRoleStepProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleContinue = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await authService.selectOnboardingRole(selectedRole);
      onRoleSelected(selectedRole);
    } catch (err: any) {
      console.error('Failed to select role:', err);
      setError(err.message || 'Failed to save role. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 mb-1">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Step 1 of 3 · Role Selection</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
          How do you want to use HoroHouse?
        </h2>
        <p className="text-sm sm:text-base text-gray-600">
          Select the persona that best describes you. We will customize your workspace, tools, and dashboards accordingly.
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-center">
          {error}
        </div>
      )}

      {/* Role Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        {ROLE_OPTIONS.map((opt) => {
          const isSelected = selectedRole === opt.role;
          const Icon = opt.icon;

          return (
            <button
              key={opt.role}
              type="button"
              onClick={() => setSelectedRole(opt.role)}
              className={cn(
                'relative text-left p-5 rounded-2xl border-2 transition-all duration-200 flex flex-col justify-between group',
                'hover:shadow-md hover:-translate-y-0.5',
                isSelected
                  ? 'border-blue-600 bg-blue-50/40 shadow-sm ring-2 ring-blue-500/20'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              )}
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center font-bold', opt.iconBg)}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-base flex items-center gap-2">
                        {opt.title}
                      </h3>
                      <span className="text-xs text-gray-500 font-medium">{opt.tagline}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full border', opt.badgeColor)}>
                      {opt.badge}
                    </span>
                    <div
                      className={cn(
                        'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all',
                        isSelected
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-gray-300 bg-transparent group-hover:border-gray-400'
                      )}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-gray-600 mb-4 leading-relaxed">
                  {opt.description}
                </p>

                <ul className="space-y-1.5 border-t border-gray-100/80 pt-3">
                  {opt.highlights.map((item, i) => (
                    <li key={i} className="text-xs text-gray-600 flex items-center gap-2">
                      <CheckCircle2 className={cn('w-3.5 h-3.5 flex-shrink-0', isSelected ? 'text-blue-600' : 'text-gray-400')} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      {/* Action Footer */}
      <div className="flex justify-end pt-4 border-t border-gray-100">
        <button
          type="button"
          onClick={handleContinue}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-blue-600 to-blue-500 text-white hover:from-blue-700 hover:to-blue-600 active:scale-[0.98] transition-all shadow-md shadow-blue-500/20 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span>Saving role...</span>
          ) : (
            <>
              <span>Continue with selected role</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
