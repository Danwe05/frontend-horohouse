'use client';

// On a phone, a small card offers the app from that phone's own store, as soon as the site opens.
import { X } from '@/components/icons';
import { useAppPrompt } from '@/lib/app-prompt';
import { useAppText } from '@/lib/app-text';
import { StoreBadge } from './StoreBadge';

const TEXT = {
  en: { title: 'Get the HoroHouse app', ios: 'Free on your iPhone. Know at once when a host answers or a booking is confirmed.', android: 'Free on your Android phone. Know at once when a host answers or a booking is confirmed.', stay: 'Stay on the website', close: 'Close' },
  fr: { title: 'Téléchargez l’application HoroHouse', ios: 'Gratuite sur votre iPhone. Soyez prévenu dès qu’un hôte répond ou qu’une réservation est confirmée.', android: 'Gratuite sur votre téléphone Android. Soyez prévenu dès qu’un hôte répond ou qu’une réservation est confirmée.', stay: 'Rester sur le site', close: 'Fermer' },
};

export default function AppPrompt() {
  const { device, close } = useAppPrompt();
  const { lang } = useAppText();
  if (!device) return null;
  const T = TEXT[lang];
  return (
    <section aria-label={T.title} className="fixed inset-x-3 bottom-[calc(var(--float-bottom,16px)+env(safe-area-inset-bottom))] z-40 mx-auto max-w-[440px] rounded-[28px] bg-white p-5 text-ink shadow-float ring-1 ring-black/5 duration-500 animate-in fade-in-0 slide-in-from-bottom-10 motion-reduce:animate-none">
      <button type="button" onClick={() => close(false)} aria-label={T.close} className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-hover"><X className="h-[18px] w-[18px]" /></button>
      <div className="flex items-start gap-4 pr-8">
        <img src="/stores/app-icon.png" alt="" width={60} height={60} className="h-[60px] w-[60px] shrink-0 rounded-[14px] shadow-card" />
        <div className="min-w-0">
          <p className="text-[17px] font-bold leading-[22px] tracking-[-0.01em]">{T.title}</p>
          <p className="mt-1 text-[14px] leading-5 text-ink-muted">{T[device]}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <StoreBadge store={device} lang={lang} height={46} onClick={() => close(true)} />
        <button type="button" onClick={() => close(false)} className="min-h-11 text-[14px] font-semibold underline underline-offset-4">{T.stay}</button>
      </div>
    </section>
  );
}
