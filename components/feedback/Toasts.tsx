'use client';

// Messages after an action, in the app's look: a white card with a round mark in the message's colour.
import { Toaster } from 'sonner';
import { AlertTriangle, Check, Info, X, type AppIcon } from '@/components/icons';
import { Loader } from '@/components/brand/Loader';

const mark = (Icon: AppIcon, color: string) => (
  <span className="flex h-9 w-9 items-center justify-center rounded-full text-white" style={{ backgroundColor: color }}><Icon size={18} strokeWidth={1.9} /></span>
);

export function Toasts() {
  return (
    <Toaster
      position="top-center" offset={20} mobileOffset={12} gap={10} visibleToasts={3} theme="light" style={{ fontFamily: 'inherit' }}
      icons={{ success: mark(Check, '#16A34A'), error: mark(X, '#E11D48'), info: mark(Info, '#155DFC'), warning: mark(AlertTriangle, '#D97706'), loading: <Loader /> }}
      toastOptions={{
        duration: 4000,
        unstyled: true,
        classNames: {
          toast: 'flex w-full items-center gap-3 rounded-[18px] border border-black/5 bg-white py-3 pl-3 pr-4 text-ink shadow-float sm:w-[380px]',
          icon: 'flex min-w-9 shrink-0 items-center justify-center',
          content: 'min-w-0 flex-1',
          title: 'text-[15px] font-semibold leading-5',
          description: 'mt-0.5 text-[14px] leading-5 text-ink-muted',
          actionButton: 'ml-auto h-9 shrink-0 rounded-full bg-ink px-4 text-[13px] font-semibold text-white',
          cancelButton: 'ml-auto h-9 shrink-0 rounded-full bg-surface-hover px-4 text-[13px] font-semibold text-ink',
        },
      }}
    />
  );
}
