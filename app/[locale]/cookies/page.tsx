'use client';

import { useEffect, useState } from 'react';
import { Toggle } from '@/components/account/ui';
import { linkCls, OtherPages, TextPage } from '@/components/info/TextPage';
import { useAppText } from '@/lib/app-text';
import { onVisitsChoice, saveVisitsChoice, visitsChoice } from '@/lib/consent';

const BROWSERS = [
  ['Chrome', 'https://support.google.com/chrome/answer/95647'], ['Safari', 'https://support.apple.com/guide/safari/manage-cookies-and-website-data-sfri11471'],
  ['Edge', 'https://support.microsoft.com/windows/microsoft-edge-browsing-data-and-privacy-bb8174ba-9d73-dcf2-9b4a-c582b4e640dd'], ['Firefox', 'https://support.mozilla.org/kb/clear-cookies-and-site-data-firefox'],
];
const TEXT = {
  en: {
    intro: 'Cookies are small notes a website leaves in your browser. Here are the ones HoroHouse uses.',
    parts: [
      ['Needed for the site to work', 'They keep you signed in and remember choices such as your language, your currency, your last searches and whether the menu is open. Without them you would have to sign in on every page.'],
      ['To count visits', 'Google Analytics tells us how many people come and which pages they open, so that we can improve them. It only starts if you accept, and its advertising features stay off.'],
      ['What we don’t do', 'We don’t show adverts from other companies and we don’t sell what we know about your visits.'],
    ],
    allow: 'Count my visits with Google Analytics', manage: 'Remove or block them', manageBody: 'You can do it at any time in your browser. You will then be signed out and your choices forgotten.', ask: 'A question?',
  },
  fr: {
    intro: 'Les cookies sont de petites notes qu’un site laisse dans votre navigateur. Voici ceux que HoroHouse utilise.',
    parts: [
      ['Nécessaires au fonctionnement', 'Ils vous gardent connecté et retiennent vos choix : langue, devise, dernières recherches, menu ouvert ou fermé. Sans eux, il faudrait vous connecter à chaque page.'],
      ['Pour compter les visites', 'Google Analytics nous dit combien de personnes viennent et quelles pages elles ouvrent, pour les améliorer. Il ne démarre que si vous acceptez, et ses fonctions publicitaires restent coupées.'],
      ['Ce que nous ne faisons pas', 'Nous n’affichons pas de publicités d’autres entreprises et nous ne vendons pas ce que nous savons de vos visites.'],
    ],
    allow: 'Compter mes visites avec Google Analytics', manage: 'Les supprimer ou les bloquer', manageBody: 'Vous pouvez le faire à tout moment dans votre navigateur. Vous serez alors déconnecté et vos choix seront oubliés.', ask: 'Une question ?',
  },
};

export default function CookiesPage() {
  const { lang } = useAppText();
  const T = TEXT[lang];
  const [counted, setCounted] = useState(false);
  useEffect(() => { setCounted(visitsChoice() === 'yes'); return onVisitsChoice((v) => setCounted(v === 'yes')); }, []);
  const parts = [
    ...T.parts.map(([title, body], i) => ({
      title,
      body: i !== 1 ? body : <><p>{body}</p><div className="mt-3 flex items-center justify-between gap-4 rounded-[20px] bg-surface-alt px-5 py-4 text-[15px] font-semibold text-ink"><span>{T.allow}</span><Toggle on={counted} onChange={(v) => saveVisitsChoice(v ? 'yes' : 'no')} label={T.allow} /></div></>,
    })),
    { title: T.manage, body: <><p>{T.manageBody}</p><p className="flex flex-wrap gap-x-5 gap-y-2">{BROWSERS.map(([n, h]) => <a key={n} href={h} target="_blank" rel="noreferrer" className={linkCls}>{n}</a>)}</p></> },
    { title: T.ask, body: <p><a href="mailto:privacy@horohouse.com" className={linkCls}>privacy@horohouse.com</a></p> },
  ];
  return <TextPage art="lock" title="Cookies" intro={T.intro} updated="2026-12-23" parts={parts}><OtherPages not="cookies" /></TextPage>;
}
