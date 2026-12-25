// The app's own words on the website (see scripts/sync-app-text.mjs). Arabic reads English for now.
import { useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import en from './en.json';
import fr from './fr.json';

/** Sentences that name "the app" say HoroHouse here */
const WEB: Record<'en' | 'fr', Record<string, string>> = {
  en: {
    'reserve.gtk_pay_title': 'Pay only on HoroHouse',
    'auth.use_google': 'This account signs in with Google. Use "Continue with Google".',
    'auth.use_apple_elsewhere': 'This account was made with Apple in the app. Choose "Forgot password?" to set a password.',
  },
  fr: {
    'reserve.gtk_pay_title': 'Payez uniquement sur HoroHouse',
    'auth.use_google': 'Ce compte se connecte avec Google. Utilisez « Continuer avec Google ».',
    'auth.use_apple_elsewhere': 'Ce compte a été créé avec Apple dans l’application. Choisissez « Mot de passe oublié ? » pour définir un mot de passe.',
  },
};

export type TextVars = Record<string, string | number>;
export type AppText = (key: string, vars?: TextVars) => string;

export function appText(lang: string, key: string, vars?: TextVars): string {
  const l = lang === 'fr' ? 'fr' : 'en';
  const dict: Record<string, string> = l === 'fr' ? fr : en;
  const n = Number(vars?.count);
  // French counts 0 as singular, English doesn't
  const one = l === 'fr' ? n >= 0 && n < 2 : n === 1;
  const raw = WEB[l][key] ?? (vars && 'count' in vars ? dict[`${key}_${one ? 'one' : 'other'}`] : undefined) ?? dict[key] ?? key;
  return raw.replace(/\{\{\s*(\w+)[^}]*\}\}/g, (_, name) => String(vars?.[name] ?? ''));
}

export function useAppText(): { t: AppText; lang: 'en' | 'fr'; locale: string } {
  const { language } = useLanguage();
  const lang = language === 'fr' ? 'fr' : 'en';
  const t = useCallback<AppText>((key, vars) => appText(lang, key, vars), [lang]);
  return { t, lang, locale: lang === 'fr' ? 'fr-FR' : 'en-GB' };
}
