'use client';

// The terms the app shows, word for word (app/legal/terms.tsx).
import Link from 'next/link';
import { linkCls, OtherPages, TextPage } from '@/components/info/TextPage';
import { useAppText } from '@/lib/app-text';

export default function TermsPage() {
  const { t, lang } = useAppText();
  const parts = [
    ['legal.terms_s1_title', 'legal.terms_s1'], ['legal.terms_s2_title', 'legal.terms_s2'], ['legal.terms_s3_title', 'legal.terms_s3'], ['legal.terms_s4_title', 'legal.terms_s4'],
    ['legal.terms_s5_title', 'legal.terms_s5'], ['legal.terms_s6_title', 'legal.terms_s6'], ['legal.terms_t7', 'legal.terms_s7'],
  ].map(([title, body]) => ({
    title: t(title),
    body: body === 'legal.terms_s4' ? <><p>{t(body)}</p><p><Link href={`/${lang}/fees`} className={linkCls}>{t('legal.learn_more_fees')}</Link></p></> : t(body),
  }));
  return <TextPage art="clipboard" title={t('legal.terms_title')} updated="2026-11-03" parts={parts}><OtherPages not="terms" /></TextPage>;
}
