'use client';

// Guest reviews, like the app: the score, what guests mention, the first cards, the rest in a sheet.
import { useCallback, useEffect, useState } from 'react';
import { Star } from '@/components/icons';
import apiClient from '@/lib/api';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { useAppText, type AppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { Person, Section, ShowAll } from './parts';

const TOPICS: Record<string, ArtName> = { location: 'pin', cleanliness: 'spray', hospitality: 'gift', comfort: 'bed', value: 'coins', security: 'shield', wifi: 'wifi', quiet: 'moon' };

export interface ReviewSummary { average: number; count: number; mentions: { topic: string; count: number }[]; location: number }

export function useReviewSummary(property: any): ReviewSummary {
  const [s, setS] = useState<ReviewSummary>({ average: Number(property?.averageRating) || 0, count: Number(property?.reviewCount) || 0, mentions: [], location: 0 });
  const id = property?._id;
  useEffect(() => {
    if (!id) return;
    let on = true;
    apiClient.getPropertyReviewStats(id).then((r: any) => {
      if (on) setS({ average: Number(r?.average ?? r?.averageRating) || 0, count: Number(r?.count ?? r?.totalReviews) || 0, mentions: Array.isArray(r?.mentions) ? r.mentions : [], location: Number(r?.subRatings?.location) || 0 });
    }).catch(() => undefined);
    return () => { on = false; };
  }, [id]);
  return s;
}
export const isFavourite = (s: ReviewSummary) => s.count >= 3 && s.average >= 4.8;

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="flex gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} style={{ width: size, height: size }} className={n <= Math.round(value) ? 'fill-[#FFC107] text-[#FFC107]' : 'fill-line text-line'} />)}
    </span>
  );
}

function ago(iso: string, t: AppText): string {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (!(days >= 1)) return t('reviews_ui.ago_today');
  const [key, n] = days < 7 ? ['days', days] : days < 30 ? ['weeks', Math.floor(days / 7)] : days < 365 ? ['months', Math.floor(days / 30)] : ['years', Math.floor(days / 365)];
  return t(`reviews_ui.ago_${key}`, { count: n });
}

export function memberFor(iso: string | undefined, t: AppText): string | null {
  const time = Date.parse(String(iso ?? ''));
  if (Number.isNaN(time)) return null;
  const months = Math.floor((Date.now() - time) / (30.44 * 86_400_000));
  if (months < 1) return t('reviews_ui.member_new');
  return months < 12 ? t('reviews_ui.member_months', { count: months }) : t('reviews_ui.member_years', { count: Math.floor(months / 12) });
}

export function ReviewCard({ r, whole }: { r: any; whole?: boolean }) {
  const { t } = useAppText();
  const [open, setOpen] = useState(!!whole);
  const who = r.userId && typeof r.userId === 'object' ? r.userId : null;
  const name = who?.name || r.userName || t('property_details.guest_fallback');
  const text = String(r.comment ?? '');
  return (
    <article>
      <div className="flex items-center gap-3">
        <Person name={name} photo={who?.profilePicture} size={48} />
        <div>
          <p className="text-[16px] font-semibold text-ink">{name}</p>
          {who?.createdAt && <p className="text-[14px] text-ink-muted">{memberFor(who.createdAt, t)}</p>}
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 text-[14px] text-ink-muted"><Stars value={r.rating} /><span>· {ago(r.createdAt, t)}</span></p>
      {text && <p className={cn('mt-2 whitespace-pre-line text-[15px] leading-6 text-ink', !open && 'line-clamp-4')}>{text}</p>}
      {!open && text.length > 200 && <button type="button" onClick={() => setOpen(true)} className="mt-1 text-[15px] font-semibold text-ink underline underline-offset-4">{t('reviews_ui.show_more')}</button>}
      {r.response && (
        <div className="mt-3 rounded-2xl bg-surface-alt p-4">
          <p className="text-[14px] font-semibold text-ink">{t('property_details.host_response')}</p>
          <p className="mt-1 text-[14px] leading-5 text-ink-muted">{r.response}</p>
        </div>
      )}
    </article>
  );
}

export default function ListingReviews({ propertyId, summary }: { propertyId: string; summary: ReviewSummary }) {
  const { t, locale } = useAppText();
  const [first, setFirst] = useState<any[]>([]);
  const [all, setAll] = useState<any[]>([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [topic, setTopic] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [how, setHow] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let on = true;
    apiClient.getPropertyReviews(propertyId, { page: 1, limit: 6 }).then((r: any) => { if (on) setFirst(r?.reviews ?? []); }).catch(() => undefined);
    return () => { on = false; };
  }, [propertyId]);

  const load = useCallback(async (n: number, about: string | null) => {
    setFailed(false);
    try {
      const r: any = await apiClient.getPropertyReviews(propertyId, { page: n, limit: 20, ...(about ? { topic: about } : {}) });
      setAll((cur) => (n === 1 ? r?.reviews ?? [] : [...cur, ...(r?.reviews ?? [])]));
      setPage(n);
      setPages(Number(r?.totalPages) || 1);
    } catch { setFailed(true); }
  }, [propertyId]);
  const show = (about: string | null) => { setTopic(about); setAll([]); setPage(0); setOpen(true); void load(1, about); };

  const favourite = isFavourite(summary);
  const score = summary.average.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const howLink = <button type="button" onClick={() => setHow(true)} className="text-[14px] font-medium text-ink-muted underline underline-offset-4 hover:text-ink">{t('reviews_ui.how_reviews_work')}</button>;
  const mentions = summary.mentions.filter((m) => TOPICS[m.topic]);

  return (
    <Section id="reviews" title={summary.count ? undefined : t('property_details.tab_reviews')}>
      {!summary.count ? (
        <div className="flex items-center gap-5 rounded-[28px] bg-surface-alt p-6">
          <Art name="star" size={60} />
          <div><p className="text-[17px] font-semibold text-ink">{t('property_details.no_reviews_yet')}</p><div className="mt-1">{howLink}</div></div>
        </div>
      ) : (
        <>
          {favourite ? (
            <div className="mb-8 flex flex-col items-center text-center">
              <div className="flex items-center gap-2"><span className="text-[60px] font-bold leading-none tracking-[-0.04em] text-ink">{score}</span></div>
              <p className="mt-3 text-[20px] font-bold text-ink">{t('property_details.guest_favorite')}</p>
              <p className="mb-2 mt-1 max-w-[340px] text-[15px] leading-6 text-ink-muted">{t('property_details.guest_favorite_sub')}</p>
              {howLink}
            </div>
          ) : (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[22px] font-bold tracking-[-0.02em] text-ink"><Star className="h-5 w-5 fill-[#FFC107] text-[#FFC107]" />{score} · {t('reviews_ui.count', { count: summary.count })}</h2>
              {howLink}
            </div>
          )}
          {mentions.length > 0 && (
            <div className="mb-8">
              <h3 className="mb-3 text-[17px] font-semibold text-ink">{t('reviews_ui.guest_reviews_mention')}</h3>
              <div className="flex flex-wrap gap-2">
                {mentions.map((m) => (
                  <button key={m.topic} type="button" onClick={() => show(m.topic)} className="flex h-12 items-center gap-2 rounded-full border border-line-strong pl-2.5 pr-4 text-[14px] text-ink transition-colors hover:border-ink">
                    <ArtIcon name={TOPICS[m.topic]} size={28} /><span className="font-semibold">{t(`reviews_ui.topic_${m.topic}`)}</span><span className="text-ink-muted">{m.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-x-12 gap-y-9 md:grid-cols-2">{first.map((r) => <ReviewCard key={r._id} r={r} />)}</div>
          {summary.count > first.length && first.length > 0 && <ShowAll onClick={() => show(null)}>{t('property_details.show_all_reviews', { count: summary.count })}</ShowAll>}
        </>
      )}
      <Sheet wide open={open} onClose={() => setOpen(false)} title={topic ? t(`reviews_ui.topic_${topic}`) : t('reviews_ui.count', { count: summary.count })}>
        <div className="space-y-8">{all.map((r) => <ReviewCard key={r._id} r={r} whole />)}</div>
        {failed && <ShowAll onClick={() => void load(page + 1, topic)}>{t('reviews_ui.retry')}</ShowAll>}
        {!failed && page > 0 && page < pages && <ShowAll onClick={() => void load(page + 1, topic)}>{t('reviews_ui.load_more')}</ShowAll>}
      </Sheet>
      <Sheet open={how} onClose={() => setHow(false)} title={t('reviews_ui.how_title')}>
        <div className="space-y-4 text-[16px] leading-6 text-ink">{[1, 2, 3, 4].map((n) => <p key={n}>{t(`reviews_ui.how_${n}`)}</p>)}</div>
      </Sheet>
    </Section>
  );
}
