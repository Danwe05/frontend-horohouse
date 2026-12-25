'use client';

import Link from 'next/link';
import { blackBtn, Page, quietBtn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useAppText } from '@/lib/app-text';
import { SUPPORT_EMAIL } from '@/lib/support';
import { cn } from '@/lib/utils';

type Tile = [ArtName, string, string];
const TEXT = {
  en: {
    title: 'Finding a place should be simple, and safe', intro: 'HoroHouse is based in Yaoundé. We bring stays, hotels, homes to rent, event halls and student housing together in one place, and you pay with the money you already use.',
    find: 'Find a place', host: 'List your place',
    why: 'Why we built it', whyBody: ['Looking for a home here often means photos that don’t match, visits you pay for, and deposits sent to someone you have never met.', 'We want you to know who you are dealing with, see the real price, and get help when something goes wrong.'],
    doing: 'What we do about it',
    does: [
      ['shield', 'We check', 'Our team checks IDs and listings. Look for the check mark on a profile and the shield on a listing.'],
      ['coins', 'You pay through HoroHouse', 'MTN MoMo or Orange Money. The host is paid about a day after you arrive, so you are covered if you can’t get in.'],
      ['star', 'Reviews from real stays', 'Only people who stayed can review a stay.'],
      ['headset', 'People who answer', 'In French and in English, by chat, WhatsApp, phone or email.'],
    ] as Tile[],
    who: 'For everyone who needs a place', kinds: [['suitcase', 'Travellers', '/properties?listingType=short_term'], ['key', 'Tenants', '/properties?listingType=rent'], ['cap', 'Students', '/students'], ['balloons', 'Celebrations', '/properties?listingType=event_hall'], ['house', 'Hosts and landlords', '/fees']] as Tile[],
    where: 'Where to find us', place: 'Awae, Yaoundé, Cameroon', talk: 'Talk to us',
  },
  fr: {
    title: 'Trouver un logement devrait être simple, et sûr', intro: 'HoroHouse est basé à Yaoundé. Nous réunissons séjours, hôtels, logements à louer, salles de fête et logements étudiants au même endroit, et vous payez avec l’argent que vous utilisez déjà.',
    find: 'Trouver un logement', host: 'Publier un logement',
    why: 'Pourquoi nous l’avons créé', whyBody: ['Chercher un logement ici, c’est souvent des photos qui ne correspondent pas, des visites payantes et des avances envoyées à quelqu’un qu’on n’a jamais vu.', 'Nous voulons que vous sachiez à qui vous avez affaire, que vous voyiez le vrai prix et que vous ayez de l’aide en cas de problème.'],
    doing: 'Ce que nous faisons',
    does: [
      ['shield', 'Nous vérifions', 'Notre équipe vérifie les identités et les annonces. Repérez la coche sur un profil et le bouclier sur une annonce.'],
      ['coins', 'Vous payez sur HoroHouse', 'MTN MoMo ou Orange Money. L’hôte est payé environ un jour après votre arrivée : vous êtes couvert si vous ne pouvez pas entrer.'],
      ['star', 'Des avis de vrais séjours', 'Seules les personnes qui ont séjourné peuvent donner leur avis sur un séjour.'],
      ['headset', 'Des personnes qui répondent', 'En français et en anglais, par chat, WhatsApp, téléphone ou e-mail.'],
    ] as Tile[],
    who: 'Pour tous ceux qui cherchent un lieu', kinds: [['suitcase', 'Voyageurs', '/properties?listingType=short_term'], ['key', 'Locataires', '/properties?listingType=rent'], ['cap', 'Étudiants', '/students'], ['balloons', 'Fêtes', '/properties?listingType=event_hall'], ['house', 'Hôtes et propriétaires', '/fees']] as Tile[],
    where: 'Où nous trouver', place: 'Awae, Yaoundé, Cameroun', talk: 'Nous écrire',
  },
};

export default function AboutPage() {
  const { lang } = useAppText();
  const T = TEXT[lang];
  const h2 = 'text-[26px] font-bold leading-tight tracking-[-0.03em] md:text-[32px]';
  return (
    <Page>
      <section className="flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-[620px]">
          <h1 className="text-[36px] font-bold leading-[1.08] tracking-[-0.04em] md:text-[54px]">{T.title}</h1>
          <p className="mt-5 text-[17px] leading-7 text-ink-muted">{T.intro}</p>
          <div className="mt-7 flex flex-wrap gap-3"><Link href={`/${lang}/properties`} className={blackBtn}>{T.find}</Link><Link href={`/${lang}/dashboard/propertyForm`} className={quietBtn}>{T.host}</Link></div>
        </div>
        <Art name="house-day" size={280} priority className="max-md:h-[180px] max-md:w-[180px] max-md:self-center" />
      </section>

      <section className="mt-16 rounded-[32px] bg-surface-alt p-7 md:mt-24 md:p-12">
        <h2 className={h2}>{T.why}</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 text-[17px] leading-7 text-ink-muted md:grid-cols-2 md:gap-12">{T.whyBody.map((p) => <p key={p}>{p}</p>)}</div>
      </section>

      <section className="mt-16 md:mt-24">
        <h2 className={h2}>{T.doing}</h2>
        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {T.does.map(([art, title, body]) => <div key={title} className="rounded-[28px] border border-line p-6 md:p-7"><ArtIcon name={art} size={56} /><h3 className="mt-4 text-[18px] font-bold tracking-[-0.01em]">{title}</h3><p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{body}</p></div>)}
        </div>
      </section>

      <section className="mt-16 md:mt-24">
        <h2 className={h2}>{T.who}</h2>
        <div className="mt-7 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
          {T.kinds.map(([art, title, to]) => <Link key={title} href={`/${lang}${to}`} className="rounded-[24px] border border-line p-5 transition-shadow hover:shadow-card"><ArtIcon name={art} size={52} /><span className="mt-3 block text-[16px] font-semibold leading-5">{title}</span></Link>)}
        </div>
      </section>

      <section className={cn('mt-16 flex flex-wrap items-center gap-6 border-t border-line pt-10 md:mt-24')}>
        <ArtIcon name="pin" size={64} />
        <div className="min-w-[200px] flex-1"><h2 className="text-[20px] font-bold tracking-[-0.02em]">{T.where}</h2><p className="mt-1 text-[16px] text-ink-muted">{T.place}</p><a href={`mailto:${SUPPORT_EMAIL}`} className="text-[16px] font-semibold underline underline-offset-4">{SUPPORT_EMAIL}</a></div>
        <Link href={`/${lang}/support#contact`} className={blackBtn}>{T.talk}</Link>
      </section>
    </Page>
  );
}
