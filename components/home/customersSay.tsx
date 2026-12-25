'use client';

// Real guest reviews of stays (4 and 5 stars, with a written comment). The section stays hidden
// until there are at least three, rather than showing made-up ones.
import React, { useEffect, useState } from 'react';
import { Star } from '@/components/icons';
import { useLanguage } from '@/contexts/LanguageContext';
import apiClient from '@/lib/api';
import { sized } from '@/lib/img';

interface HomeReview {
  _id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  userName?: string;
  userId?: { name?: string; profilePicture?: string } | string | null;
}

const firstNameAndInitial = (name?: string) => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
};

export default function CustomersSay() {
  const { language } = useLanguage();
  const isRtl = language === 'ar';
  const fr = language === 'fr';
  const [reviews, setReviews] = useState<HomeReview[]>([]);

  useEffect(() => {
    let live = true;
    apiClient
      .request({ method: 'GET', url: '/reviews', params: { reviewType: 'stay', minRating: 4, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' } })
      .then((r: any) => {
        const list: HomeReview[] = (r?.reviews ?? r?.data?.reviews ?? []).filter((x: HomeReview) => (x.comment ?? '').trim().length >= 20);
        if (live) setReviews(list.slice(0, 8));
      })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  if (reviews.length < 3) return null;

  return (
    <div className="px-5 py-10 md:px-10 md:py-14" dir={isRtl ? 'rtl' : 'ltr'}>
      <section className="mx-auto max-w-[1440px]">
        <h2 className="mb-6 text-[20px] font-semibold tracking-[-0.01em] text-ink md:text-[22px]">
          {fr ? 'Ce que disent nos voyageurs' : 'What guests say'}
        </h2>
        <div className="flex overflow-x-auto -mx-5 gap-4 snap-x snap-mandatory scroll-px-5 px-5 pb-2 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {reviews.map((r) => {
            const user = typeof r.userId === 'object' && r.userId ? r.userId : null;
            const name = firstNameAndInitial(user?.name ?? r.userName) || (fr ? 'Voyageur' : 'Guest');
            const date = new Date(r.createdAt).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { month: 'long', year: 'numeric' });
            return (
              <div key={r._id} className="flex flex-col snap-start shrink-0 w-[300px] md:w-[380px] p-6 lg:p-8 rounded-3xl border border-line bg-white h-[260px]">
                <div className="flex items-center gap-1 mb-4" aria-label={`${r.rating}/5`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`w-3.5 h-3.5 ${i < Math.round(r.rating) ? 'fill-[#FFC107] text-[#FFC107]' : 'text-line-strong'}`} />
                  ))}
                </div>
                <p className="text-[15px] text-ink leading-relaxed flex-1 line-clamp-5">“{r.comment!.trim()}”</p>
                <div className="flex items-center gap-3 mt-4">
                  {user?.profilePicture
                    ? <img src={sized(user.profilePicture, 96)} alt="" loading="lazy" decoding="async" className="w-10 h-10 rounded-full object-cover" />
                    : <span className="w-10 h-10 rounded-full bg-surface-hover flex items-center justify-center text-[15px] font-semibold">{name[0]}</span>}
                  <div>
                    <p className="text-[15px] font-semibold text-ink">{name}</p>
                    <p className="text-[13px] text-ink-muted">{date}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
