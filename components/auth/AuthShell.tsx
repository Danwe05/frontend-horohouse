'use client';

// The app's sign-in look on the website: one white card, an icon (3D for success and error), soft pill fields, an
// outlined Google button and a black main button. Blue stays in the logo.
import { Loader } from '@/components/brand/Loader';
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Globe } from '@/components/icons';
import LanguageCurrencyModal from '@/components/layout/LanguageCurrencyModal';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useAppText } from '@/lib/app-text';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

export function AuthShell({ title, subtitle, art, scene, onBack, steps, children }: {
  title: string; subtitle?: string; art?: ArtName; /** a success or error screen: the 3D illustration instead of the icon */ scene?: boolean; onBack?: () => void; steps?: { current: number; total: number }; children: ReactNode;
}) {
  const { t, lang } = useAppText();
  const { language } = useLanguage();
  const [langOpen, setLangOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-white md:bg-surface-alt">
      <header className="flex h-[72px] shrink-0 items-center justify-between px-5 md:h-[80px] md:px-10">
        <Link href={`/${language}`} aria-label="HoroHouse"><img src="/logoHoroHouseBleueOrdinateur.png" alt="HoroHouse" className="h-9 w-auto md:h-10" /></Link>
        <button type="button" onClick={() => setLangOpen(true)} className="flex h-10 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-hover">
          <Globe className="h-[18px] w-[18px]" strokeWidth={1.75} /> {language === 'ar' ? 'العربية' : lang === 'fr' ? 'Français' : 'English'}
        </button>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pb-12 md:items-center md:pb-20">
        <div className="w-full max-w-[480px] md:rounded-[32px] md:bg-white md:p-10 md:shadow-card">
          {(onBack || steps) && (
            <div className="mb-4 flex h-10 items-center justify-between">
              {onBack ? (
                <button type="button" onClick={onBack} aria-label={t('common.back')} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-ink transition-colors hover:bg-line"><ArrowLeft className="h-5 w-5" /></button>
              ) : <span className="w-10" />}
              {steps && (
                <div className="flex items-center gap-1.5" role="img" aria-label={t('register.step_of', { n: steps.current, total: steps.total })}>
                  {Array.from({ length: steps.total }, (_, i) => (
                    <span key={i} className={cn('h-2 rounded-full transition-all', i + 1 === steps.current ? 'w-6 bg-ink' : i + 1 < steps.current ? 'w-2 bg-ink' : 'w-2 bg-line-strong')} />
                  ))}
                </div>
              )}
              <span className="w-10" />
            </div>
          )}
          <div className="mb-7 flex flex-col items-center text-center">
            {art && (scene ? <Art name={art} size={92} priority className="mb-4" /> : <ArtIcon name={art} size={92} className="mb-4" />)}
            <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-ink md:text-[32px]">{title}</h1>
            {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{subtitle}</p>}
          </div>
          {children}
        </div>
      </main>
      <LanguageCurrencyModal isOpen={langOpen} onClose={() => setLangOpen(false)} />
    </div>
  );
}

export const PillInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; secret?: boolean; left?: ReactNode; showLabel?: boolean }>(
  function PillInput({ label, error, secret, left, showLabel, className, id, ...rest }, ref) {
    const { t } = useAppText();
    const [shown, setShown] = useState(false);
    return (
      <div className={className}>
        {showLabel && <label htmlFor={id} className="mb-2 ml-1 block text-[14px] font-semibold text-ink">{label}</label>}
        <div className={cn('flex h-[56px] items-center rounded-full border-[1.5px] px-5 transition-colors focus-within:border-ink focus-within:bg-white',
          error ? 'border-destructive bg-destructive/5' : 'border-transparent bg-surface-hover')}>
          {left}
          <input
            ref={ref} id={id} placeholder={label} {...rest}
            type={secret ? (shown ? 'text' : 'password') : rest.type}
            aria-label={label} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
            className="h-full w-full min-w-0 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-muted"
          />
          {secret && (
            <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? t('auth.hide_password') : t('auth.show_password')} className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-line hover:text-ink">
              {shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          )}
        </div>
        {error && <p id={`${id}-error`} className="ml-5 mt-1.5 text-[13px] font-medium text-destructive">{error}</p>}
      </div>
    );
  });

const pill = 'flex h-[56px] w-full items-center justify-center gap-3 rounded-full text-[16px] transition-[background-color,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

export function BlackButton({ children, loading, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return <button type="submit" {...rest} disabled={rest.disabled || loading} aria-busy={loading} className={cn(pill, 'bg-ink font-bold text-white hover:bg-black', className)}>{loading ? <Loader className="text-current" /> : children}</button>;
}

export function OutlineButton({ children, loading, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return <button type="button" {...rest} disabled={rest.disabled || loading} aria-busy={loading} className={cn(pill, 'border border-line-strong bg-white font-semibold text-ink hover:bg-surface-alt', className)}>{loading ? <Loader className="text-current" /> : children}</button>;
}

export function GoogleButton({ onClick, loading, highlight }: { onClick: () => void; loading?: boolean; highlight?: boolean }) {
  const { t } = useAppText();
  return (
    <OutlineButton onClick={onClick} loading={loading} className={highlight ? 'border-2 border-ink' : ''}>
      <svg className="h-[22px] w-[22px]" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {t('auth.continue_google')}
    </OutlineButton>
  );
}

export function OrLine() {
  const { t } = useAppText();
  return <div className="my-5 flex items-center gap-4 text-[14px] text-ink-muted"><span className="h-px flex-1 bg-line" />{t('auth.or')}<span className="h-px flex-1 bg-line" /></div>;
}

export function SwitchLine({ text, link, href, onClick }: { text: string; link: string; href: string; onClick?: () => void }) {
  return <p className="mt-6 text-center text-[15px] text-ink-soft">{text} <Link href={href} onClick={onClick} className="font-semibold text-ink underline underline-offset-4">{link}</Link></p>;
}

export function ErrorLine({ text }: { text?: string | null }) {
  return <div role="alert">{text ? <p className="flex items-start gap-2.5 rounded-2xl bg-destructive/10 px-4 py-3 text-[14px] font-medium text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{text}</p> : null}</div>;
}

export function TermsLine() {
  const { t } = useAppText();
  const { language } = useLanguage();
  const a = 'font-medium text-ink underline underline-offset-2';
  return (
    <p className="text-center text-[13px] leading-relaxed text-ink-muted">
      {t('register.terms_prefix')} <Link href={`/${language}/privacy`} target="_blank" className={a}>{t('profile.privacy_policy')}</Link> {t('register.terms_and')} <Link href={`/${language}/terms`} target="_blank" className={a}>{t('profile.terms_of_service')}</Link>.
    </p>
  );
}
