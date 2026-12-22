'use client';

import React, { useState } from 'react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import {
  Phone,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { authService } from '@/lib/auth';

interface GooglePhoneStepProps {
  initialPhone?: string | null;
  onBack: () => void;
  onPhoneSaved: (phone: string) => void;
}

export function GooglePhoneStep({ initialPhone, onBack, onPhoneSaved }: GooglePhoneStepProps) {
  // Strip initial phone of leading plus if present for PhoneInput value
  const defaultRaw = initialPhone
    ? initialPhone.replace(/^\+/, '')
    : '237'; // Default to Cameroon (+237) or user's country

  const [phone, setPhone] = useState(defaultRaw);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formattedPhone = '+' + phone.replace(/\D/g, '');

  const handleContinue = async () => {
    setError(null);
    const cleanDigits = phone.replace(/\D/g, '');

    // Basic length check (international numbers usually have 8 to 15 digits)
    if (cleanDigits.length < 8) {
      setError('Please enter a complete phone number including your country code.');
      return;
    }

    setIsLoading(true);
    try {
      await authService.setOnboardingPhone(formattedPhone);
      onPhoneSaved(formattedPhone);
    } catch (err: any) {
      console.error('Failed to set phone:', err);
      // Give clean, friendly error messages
      if (err.message && err.message.toLowerCase().includes('already registered')) {
        setError('This phone number is already registered to another account. Please use a different phone number.');
      } else {
        setError(err.message || 'Failed to save phone number. Please verify and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 mb-1">
          <Phone className="w-3.5 h-3.5" />
          <span>Step 2 of 3 · Phone Number</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
          Connect your phone number
        </h2>
        <p className="text-sm sm:text-base text-gray-600">
          We use your phone number for secure communications, visit scheduling, and booking updates.
        </p>
      </div>

      <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200/80 p-6 sm:p-8 shadow-sm space-y-5">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200/80 rounded-xl text-red-700 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-500" />
            <div className="leading-snug">{error}</div>
          </div>
        )}

        <div>
          <label htmlFor="onboarding-phone-input" className="block text-sm font-semibold text-gray-700 mb-2">
            Phone Number <span className="text-red-500">*</span>
          </label>
          <PhoneInput
            country="cm"
            value={phone}
            onChange={(val) => {
              setPhone(val);
              if (error) setError(null);
            }}
            disabled={isLoading}
            enableSearch
            searchPlaceholder="Search country..."
            inputProps={{
              id: 'onboarding-phone-input',
              name: 'phone',
              autoComplete: 'tel',
              autoFocus: true,
            }}
            containerClass="w-full"
            inputStyle={{
              width: '100%',
              height: '52px',
              fontSize: '15px',
              fontWeight: '500',
              borderRadius: '12px',
              border: '1.5px solid #e5e7eb',
              backgroundColor: '#f9fafb',
              color: '#111827',
              paddingLeft: '56px',
            }}
            buttonStyle={{
              borderRadius: '12px 0 0 12px',
              border: '1.5px solid #e5e7eb',
              backgroundColor: '#f9fafb',
              borderRight: 'none',
              paddingLeft: '6px',
            }}
            dropdownStyle={{
              borderRadius: '12px',
              border: '1px solid #e5e7eb',
              fontSize: '13px',
              maxHeight: '220px',
              zIndex: 9999,
            }}
          />
          <p className="text-xs text-gray-500 mt-2 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-gray-400" />
            <span>Format: International standard (E.164). Your phone will be stored securely.</span>
          </p>
        </div>

        <div className="rounded-xl bg-blue-50/60 border border-blue-100 p-3.5 text-xs text-blue-900/80 space-y-1">
          <p className="font-semibold text-blue-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            Why is this needed?
          </p>
          <p className="leading-relaxed">
            HoroHouse connects renters, hosts, landlords, and agents. Having a verified contact number prevents spam, protects listings, and ensures quick communication.
          </p>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100 max-w-xl mx-auto">
        <button
          type="button"
          onClick={onBack}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 active:scale-[0.98] transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Role</span>
        </button>

        <button
          type="button"
          onClick={handleContinue}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-blue-600 to-blue-500 text-white hover:from-blue-700 hover:to-blue-600 active:scale-[0.98] transition-all shadow-md shadow-blue-500/20 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span>Saving phone...</span>
          ) : (
            <>
              <span>Review Profile</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
