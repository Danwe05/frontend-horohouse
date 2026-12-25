'use client';

// The app's sheet: slides from the bottom on phones, a centred card on computers.
import type { ReactNode } from 'react';
import { X } from '@/components/icons';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

export function Sheet({ open, onClose, title, children, footer, wide = false }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const { t } = useAppText();
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          'flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0',
          'bottom-0 left-0 top-auto max-w-none translate-x-0 translate-y-0 rounded-b-none rounded-t-[28px]',
          'sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]',
          wide ? 'sm:max-w-[760px]' : 'sm:max-w-[520px]',
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pb-3 pt-6">
          <DialogTitle className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">{title}</DialogTitle>
          <button type="button" onClick={onClose} aria-label={t('reserve.close')} className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-hover text-ink transition-colors hover:bg-line">
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {footer && <div className="shrink-0 border-t border-line px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}
