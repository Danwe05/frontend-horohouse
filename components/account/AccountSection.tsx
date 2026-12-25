'use client';

// /account/<section>: the list of settings at the left on computers, a back link on phones.
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft } from '@/components/icons';
import { Art } from '@/components/brand/Art';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { useMe } from './me';
import { mayStudy, SECTIONS, type SectionKey } from './sections';
import { LoginFirst, Page, Skeleton, useSignedIn } from './ui';

const loading = () => <Skeleton rows={4} />;
const PersonalInfo = dynamic(() => import('./PersonalInfo'), { loading });
const Security = dynamic(() => import('./Security'), { loading });
const Identity = dynamic(() => import('./Identity'), { loading });
const Payments = dynamic(() => import('./Payments'), { loading });
const Notifications = dynamic(() => import('./Notifications'), { loading });
const Privacy = dynamic(() => import('./Privacy'), { loading });
const CloseAccount = dynamic(() => import('./CloseAccount'), { loading });
const PreferencesSettings = dynamic(() => import('@/components/settings/PreferencesSettings').then((m) => m.PreferencesSettings), { loading });
const Student = dynamic(() => import('./Student'), { loading });

/** The search preferences start from what is saved, so wait for the full record */
function Preferences() {
  const { me } = useMe();
  return me ? <PreferencesSettings user={me} /> : <Skeleton rows={4} />;
}

export default function AccountSection({ section }: { section: SectionKey }) {
  const { t, lang } = useAppText();
  const { language } = useLanguage();
  const { ready, user } = useSignedIn();
  const s = SECTIONS.find((x) => x.key === section)!;
  const [title, sub] = s[lang];
  if (!ready) return <Page><Skeleton rows={4} /></Page>;
  if (!user) return <Page><LoginFirst art={s.art} title={title} sub={sub} /></Page>;
  return (
    <Page>
      <div className="grid grid-cols-1 gap-x-14 lg:grid-cols-[290px_minmax(0,1fr)]">
        <nav aria-label={t('profile.section_settings')} className="hidden lg:block">
          <div className="sticky top-[108px]">
            <Link href={`/${language}/account`} className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold hover:underline"><ArrowLeft className="h-4 w-4" />{t('profile.title')}</Link>
            <ul className="space-y-1">
              {SECTIONS.filter((x) => x.key !== 'student' || mayStudy(user.role)).map((x) => (
                <li key={x.key}><Link href={`/${language}/account/${x.key}`} aria-current={x.key === section ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] transition-colors', x.key === section ? 'bg-surface-hover font-semibold' : 'font-medium text-ink-muted hover:bg-surface-alt hover:text-ink')}><Art name={x.art} size={30} />{x[lang][0]}</Link></li>
              ))}
            </ul>
          </div>
        </nav>
        <div className="min-w-0">
          <Link href={`/${language}/account`} aria-label={t('common.back')} className="mb-5 flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover hover:bg-line lg:hidden"><ArrowLeft className="h-5 w-5" /></Link>
          {section !== 'preferences' && (
            <div className="mb-7 flex items-center gap-4">
              <div className="min-w-0 flex-1"><h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{title}</h1><p className="mt-1.5 text-[15px] text-ink-muted">{sub}</p></div>
              <Art name={s.art} size={72} priority />
            </div>
          )}
          {section === 'personal-info' && <PersonalInfo />}
          {section === 'security' && <Security />}
          {section === 'identity' && <Identity />}
          {section === 'payments' && <Payments />}
          {section === 'notifications' && <Notifications />}
          {section === 'preferences' && <Preferences />}
          {section === 'student' && <Student />}
          {section === 'privacy' && <Privacy />}
          {section === 'close' && <CloseAccount />}
        </div>
      </div>
    </Page>
  );
}
