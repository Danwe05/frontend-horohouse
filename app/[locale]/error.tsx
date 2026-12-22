'use client';

import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import * as Sentry from '@sentry/nextjs';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App error:', error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6 font-sans antialiased bg-white">
      <div className="max-w-md w-full text-center flex flex-col items-center">
        
        {/* Icon Container */}
        <div className="w-14 h-14 bg-[#F7F7F7] rounded-full flex items-center justify-center mb-6">
          <AlertCircle className="w-7 h-7 text-[#155dfc]" strokeWidth={1.5} />
        </div>

        {/* Text Content */}
        <h2 className="text-[22px] font-semibold tracking-tight text-[#222222] mb-2">
          Something went wrong
        </h2>
        <p className="text-[15px] text-[#717171] mb-8 leading-relaxed max-w-sm">
          We couldn&apos;t load this page. Please try again, or contact support if it keeps happening.
        </p>

        {/* Primary Action Button */}
        <button
          onClick={reset}
          className="bg-[#222222] hover:bg-black text-white font-semibold text-[15px] px-8 py-3.5 rounded-xl transition-all active:scale-[0.98] w-full sm:w-auto"
        >
          Try again
        </button>
        
      </div>
    </div>
  );
}