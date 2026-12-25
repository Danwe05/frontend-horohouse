'use client';

// Google Analytics, only for people who said yes. A small card asks once; the answer is kept in
// this browser and can be changed on the cookies page.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { useAppPrompt } from '@/lib/app-prompt';
import { useAppText } from '@/lib/app-text';
import { onVisitsChoice, saveVisitsChoice, visitsChoice, type VisitsChoice } from '@/lib/consent';
import { cn } from '@/lib/utils';

const ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
// Pages where a card over the bottom of the screen would be in the way
const BUSY = /^\/(en|fr|ar)\/(auth|onboarding|payment|reserve|dashboard\/message|dashboard\/propertyForm|dashboard\/hall-form|languages\/[^/]+\/(play|story))(\/|$)/;
const TEXT = {
  en: { title: 'May we count your visit?', body: 'Google Analytics shows us which pages are used, so we can improve them. No adverts.', more: 'Learn more', yes: 'Accept', no: 'Refuse' },
  fr: { title: 'Pouvons-nous compter votre visite ?', body: 'Google Analytics nous montre les pages utilisées, pour les améliorer. Pas de publicité.', more: 'En savoir plus', yes: 'Accepter', no: 'Refuser' },
};

export default function GoogleAnalytics({ nonce }: { nonce?: string }) {
  const path = usePathname() ?? '';
  const { lang } = useAppText();
  const { device } = useAppPrompt();
  // undefined: not read yet, so nothing flashes for someone who already answered
  const [choice, setChoice] = useState<VisitsChoice | null | undefined>(undefined);
  useEffect(() => { setChoice(visitsChoice()); return onVisitsChoice(setChoice); }, []);

  if (!ID) return null;
  if (choice === 'yes') {
    return (
      <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${ID}`} strategy="afterInteractive" nonce={nonce} />
        <Script id="google-analytics" strategy="afterInteractive" nonce={nonce}>
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
gtag('js', new Date());
gtag('config', '${ID}');`}
        </Script>
      </>
    );
  }
  // One card at a time: the app's first, on phones
  if (choice !== null || device !== null || BUSY.test(path)) return null;
  const T = TEXT[lang];
  return (
    <section aria-label={T.title} className="fixed inset-x-3 bottom-[calc(var(--float-bottom,16px)+env(safe-area-inset-bottom))] z-40 rounded-[24px] bg-white p-5 shadow-float md:inset-x-auto md:bottom-6 md:left-6 md:w-[380px]">
      <p className="text-[16px] font-semibold text-ink">{T.title}</p>
      <p className="mt-1 text-[14px] leading-5 text-ink-muted">{T.body} <Link href={`/${lang}/cookies`} className="font-semibold text-ink underline underline-offset-4">{T.more}</Link></p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => saveVisitsChoice('no')} className={cn(quietBtn, 'w-full')}>{T.no}</button>
        <button type="button" onClick={() => saveVisitsChoice('yes')} className={cn(blackBtn, 'w-full')}>{T.yes}</button>
      </div>
    </section>
  );
}
