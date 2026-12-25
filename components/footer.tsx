'use client';

// Site footer: the app and its stores first, then every part of the site, help, payments and news.
import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { StoreBadge } from '@/components/app/StoreBadge';
import { Loader } from '@/components/brand/Loader';
import { Globe, Instagram, Linkedin, Mail, MessageCircle, Phone, Tiktok } from '@/components/icons';
import LanguageCurrencyModal from '@/components/layout/LanguageCurrencyModal';
import { useLanguage } from '@/contexts/LanguageContext';
import apiClient from '@/lib/api';
import { getLocalizedHref, languages } from '@/lib/i18n';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/support';

// Only HoroHouse's own pages: facebook.com/horohouse and instagram.com/horohouse belong to other people
const SOCIAL = [
  { icon: Instagram, href: 'https://www.instagram.com/horohouseofficiel', label: 'Instagram' },
  { icon: Tiktok, href: 'https://www.tiktok.com/@horohouseofficiel', label: 'TikTok' },
  { icon: Linkedin, href: 'https://linkedin.com/company/horohouse', label: 'LinkedIn' },
];
const PAY = [['mtn', 'MTN Mobile Money'], ['orange-money', 'Orange Money'], ['visa', 'Visa']];

const TEXT = {
  en: {
    appTitle: 'HoroHouse in your pocket', appBody: 'Book, pay and talk to hosts from your phone. The app is free, for iPhone and Android.', scan: 'Scan with your phone’s camera', web: 'Web app', webTop: 'Use it in your browser',
    discover: 'Discover', stays: 'Short stays', hotels: 'Hotels', rentals: 'Homes to rent', halls: 'Event halls', campus: 'Student homes', roommates: 'Roommates',
    towns: 'Popular searches', staysIn: 'Stays in', rentIn: 'Rentals in', studios: 'Furnished studios', all: 'All listings',
    you: 'Your space', trips: 'Your trips', saved: 'Saved homes', seen: 'Recently viewed', account: 'Your account',
    support: 'Support', help: 'Help centre', contact: 'Contact us', cookies: 'Cookies', deleteAccount: 'Delete my account',
    hosting: 'Hosting', listPlace: 'List your place', hostDashboard: 'Host dashboard', agents: 'Find an agent', fees: 'Service fees',
    about: 'About us', articles: 'Articles', scholarships: 'Scholarships', essentials: 'Essentials', languages: 'Languages',
    talk: 'Talk to us', call: 'Call us', pay: 'Ways to pay', follow: 'Follow us',
    news: 'Stay in the loop', newsDesc: 'New homes and offers in your city, once in a while.', email: 'Email address', subscribe: 'Subscribe',
    badEmail: 'Enter a valid email address.', subscribed: 'You are subscribed.', failed: 'That did not work. Try again.',
    terms: 'Terms', privacy: 'Privacy', sitemap: 'Sitemap',
  },
  fr: {
    appTitle: 'HoroHouse dans votre poche', appBody: 'Réservez, payez et parlez aux hôtes depuis votre téléphone. L’application est gratuite, sur iPhone et Android.', scan: 'Scannez avec l’appareil photo de votre téléphone', web: 'Application web', webTop: 'Dans votre navigateur',
    discover: 'Découvrir', stays: 'Courts séjours', hotels: 'Hôtels', rentals: 'Logements à louer', halls: 'Salles de fête', campus: 'Logements étudiants', roommates: 'Colocataires',
    towns: 'Recherches populaires', staysIn: 'Séjours à', rentIn: 'Locations à', studios: 'Studios meublés', all: 'Toutes les annonces',
    you: 'Votre espace', trips: 'Vos voyages', saved: 'Vos favoris', seen: 'Vus récemment', account: 'Votre compte',
    support: 'Assistance', help: 'Centre d’aide', contact: 'Nous contacter', cookies: 'Cookies', deleteAccount: 'Supprimer mon compte',
    hosting: 'Accueil de voyageurs', listPlace: 'Publier un logement', hostDashboard: 'Espace hôte', agents: 'Trouver un agent', fees: 'Frais de service',
    about: 'À propos', articles: 'Articles', scholarships: 'Bourses', essentials: 'Essentiels', languages: 'Langues',
    talk: 'Nous parler', call: 'Nous appeler', pay: 'Moyens de paiement', follow: 'Nous suivre',
    news: 'Restez informé', newsDesc: 'Nouveaux logements et offres dans votre ville, de temps en temps.', email: 'Adresse e-mail', subscribe: 'S’abonner',
    badEmail: 'Entrez une adresse e-mail valide.', subscribed: 'Vous êtes abonné.', failed: 'Cela n’a pas marché. Réessayez.',
    terms: 'Conditions', privacy: 'Confidentialité', sitemap: 'Plan du site',
  },
};

export default function Footer() {
  const { language } = useLanguage();
  const lang = language === 'fr' ? 'fr' : 'en';
  const t = TEXT[lang];
  const href = (h: string) => getLocalizedHref(h, language);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast.error(t.badEmail); return; }
    setBusy(true);
    try {
      await apiClient.subscribeNewsletter(email);
      toast.success(t.subscribed);
      setEmail('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t.failed);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { title: t.discover, links: [[t.stays, '/stays'], [t.hotels, '/hotels'], [t.rentals, '/rent'], [t.halls, '/event-halls'], [t.campus, '/students'], [t.roommates, '/students/roommates']] },
    { title: t.towns, links: [[`${t.staysIn} Yaoundé`, '/stays/yaounde'], [`${t.staysIn} Douala`, '/stays/douala'], [`${t.rentIn} Yaoundé`, '/rent/yaounde'], [`${t.rentIn} Douala`, '/rent/douala'], [t.studios, '/stays/studio'], [t.all, '/properties']] },
    { title: t.you, links: [[t.trips, '/trips'], [t.saved, '/wishlists'], [t.seen, '/viewed-properties'], [t.account, '/account']] },
    { title: t.hosting, links: [[t.listPlace, '/dashboard/propertyForm'], [t.hostDashboard, '/dashboard'], [t.agents, '/agents'], [t.fees, '/fees']] },
    { title: t.support, links: [[t.help, '/support'], [t.contact, '/support#contact'], [t.cookies, '/cookies'], [t.deleteAccount, '/delete-account']] },
    { title: 'HoroHouse', links: [[t.about, '/about'], [t.articles, '/insights'], [t.scholarships, '/students/scholarships'], [t.essentials, '/essentials'], [t.languages, '/languages']] },
  ];
  const small = 'mb-3 text-[15px] font-semibold';
  const reach = 'inline-flex items-center gap-2.5 text-[15px] text-ink-soft hover:underline';

  return (
    <footer className="border-t border-line bg-surface-alt text-ink" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <section id="get-app" aria-label={t.appTitle} className="mt-10 flex scroll-mt-28 flex-col gap-8 rounded-[28px] bg-white p-6 shadow-soft ring-1 ring-line sm:p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="min-w-0">
            <div className="flex items-center gap-4">
              <img src="/stores/app-icon.png" alt="" width={64} height={64} loading="lazy" className="h-16 w-16 shrink-0 rounded-[15px] shadow-card" />
              <h2 className="text-[24px] font-bold leading-tight tracking-[-0.03em] md:text-[30px]">{t.appTitle}</h2>
            </div>
            <p className="mt-4 max-w-[520px] text-[16px] leading-6 text-ink-muted">{t.appBody}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <StoreBadge store="ios" lang={lang} height={52} />
              <StoreBadge store="android" lang={lang} height={52} />
              <Link href={href('/')} className="inline-flex h-[52px] items-center gap-3 rounded-lg border border-ink bg-white px-4 transition-colors hover:bg-surface-hover">
                <Globe className="h-7 w-7" strokeWidth={1.5} />
                <span className="leading-tight"><span className="block text-[11px]">{t.webTop}</span><span className="block text-[18px] font-semibold tracking-[-0.01em]">{t.web}</span></span>
              </Link>
            </div>
          </div>
          <div className="hidden shrink-0 flex-col items-center gap-3 lg:flex">
            <img src="/stores/get-app-qr.svg" alt="" width={132} height={132} loading="lazy" className="h-[132px] w-[132px]" />
            <p className="max-w-[170px] text-center text-[13px] leading-[18px] text-ink-muted">{t.scan}</p>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-3 xl:grid-cols-6">
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="mb-4 text-[15px] font-semibold">{col.title}</h3>
              <ul className="space-y-3.5">
                {col.links.map(([label, to]) => (
                  <li key={to}><Link href={href(to)} className="text-[15px] text-ink-soft hover:underline">{label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-10 border-t border-line py-10 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr]">
          <div>
            <h3 className={small}>{t.talk}</h3>
            <ul className="space-y-3">
              <li><a href={`https://wa.me/${SUPPORT_PHONE.slice(1)}`} target="_blank" rel="noopener noreferrer" className={reach}><MessageCircle className="h-[18px] w-[18px]" />WhatsApp</a></li>
              <li><a href={`tel:${SUPPORT_PHONE}`} className={reach}><Phone className="h-[18px] w-[18px]" />{t.call}</a></li>
              <li><a href={`mailto:${SUPPORT_EMAIL}`} className={reach}><Mail className="h-[18px] w-[18px]" />{SUPPORT_EMAIL}</a></li>
            </ul>
          </div>
          <div>
            <h3 className={small}>{t.pay}</h3>
            <ul className="flex flex-wrap gap-2.5">
              {PAY.map(([file, name]) => <li key={file} className="flex h-11 w-[68px] items-center justify-center rounded-xl bg-white p-2 ring-1 ring-line"><img src={`/payments/${file}.png`} alt={name} loading="lazy" className="max-h-full max-w-full object-contain" /></li>)}
            </ul>
            <h3 className={`${small} mt-7`}>{t.follow}</h3>
            <div className="flex gap-2.5">
              {SOCIAL.map(({ icon: Icon, href: link, label }) => (
                <a key={label} href={link} aria-label={label} title={label} target="_blank" rel="noopener noreferrer" className="flex h-11 w-11 items-center justify-center rounded-full bg-white ring-1 ring-line transition-colors hover:bg-surface-hover"><Icon className="h-5 w-5" /></a>
              ))}
            </div>
          </div>
          <div className="md:col-span-2 xl:col-span-1">
            <h3 className="mb-2 text-[15px] font-semibold">{t.news}</h3>
            <p className="mb-4 text-[14px] leading-relaxed text-ink-muted">{t.newsDesc}</p>
            <form onSubmit={subscribe} noValidate className="flex flex-col gap-2.5 sm:flex-row">
              <label className="sr-only" htmlFor="footer-email">{t.email}</label>
              <input id="footer-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.email} disabled={busy}
                className="h-12 w-full min-w-0 rounded-xl border border-field bg-white px-4 text-[16px] text-ink outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink disabled:opacity-60" />
              <button type="submit" disabled={busy} className="flex h-12 shrink-0 items-center justify-center rounded-xl bg-ink px-6 text-[15px] font-semibold text-white transition-colors hover:bg-black disabled:opacity-60">
                {busy ? <Loader className="text-current" /> : t.subscribe}
              </button>
            </form>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-5 border-t border-line py-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-soft">
            <span>© {new Date().getFullYear()} HoroHouse</span>
            <span aria-hidden>·</span>
            {/* Brand slogan: the same in every language */}
            <span className="font-medium text-ink">Votre toit, notre mission.</span>
            <span aria-hidden>·</span>
            <Link href={href('/terms')} className="hover:underline">{t.terms}</Link>
            <span aria-hidden>·</span>
            <Link href={href('/privacy')} className="hover:underline">{t.privacy}</Link>
            <span aria-hidden>·</span>
            <a href="/sitemap.xml" className="hover:underline">{t.sitemap}</a>
          </div>
          <button type="button" onClick={() => setLangOpen(true)} className="flex items-center gap-2 self-start text-[14px] font-semibold hover:underline">
            <Globe className="h-4 w-4" strokeWidth={1.75} />
            {languages[language as keyof typeof languages]?.name ?? 'English'} · FCFA
          </button>
        </div>
      </div>
      <LanguageCurrencyModal isOpen={langOpen} onClose={() => setLangOpen(false)} />
    </footer>
  );
}
