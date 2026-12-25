'use client';

// The app's privacy text (app/legal/privacy.tsx), plus what only concerns the website.
import Link from 'next/link';
import { linkCls, OtherPages, TextPage } from '@/components/info/TextPage';
import { useAppText } from '@/lib/app-text';

export default function PrivacyPage() {
  const { t, lang } = useAppText();
  const fr = lang === 'fr';
  const parts = [
    ...[1, 2, 3, 4].map((n) => ({ title: t(`legal.privacy_s${n}_title`), body: t(`legal.privacy_s${n}`) })),
    {
      title: fr ? '5. Sur le site' : '5. On the website',
      body: (
        <>
          <p>{fr ? 'Quand vous visitez le site, nous recevons aussi votre adresse IP, votre navigateur, votre appareil et les pages que vous ouvrez. Cela sert à protéger les comptes et à savoir ce qui marche. Nous utilisons Google Analytics pour compter les visites.'
            : 'When you visit the website, we also receive your IP address, your browser and device, and the pages you open. We use this to protect accounts and to see what works. We use Google Analytics to count visits.'}</p>
          <p><Link href={`/${lang}/cookies`} className={linkCls}>{fr ? 'Les cookies que nous utilisons' : 'The cookies we use'}</Link></p>
        </>
      ),
    },
    {
      title: fr ? '6. Supprimer votre compte' : '6. Delete your account',
      body: <p><Link href={`/${lang}/delete-account`} className={linkCls}>{fr ? 'Comment faire, ce qui est supprimé et ce qui est conservé' : 'How to do it, what is deleted and what is kept'}</Link></p>,
    },
  ];
  return <TextPage art="shield" title={t('legal.privacy_title')} updated="2026-12-23" parts={parts}><OtherPages not="privacy" /></TextPage>;
}
